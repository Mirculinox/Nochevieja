import { NextRequest, NextResponse } from "next/server";
import {
  bumpGameState,
  getSupabaseAdmin,
  logActivity,
  verifyAdminCode,
} from "@/lib/supabase-admin";
import { applyCluesToNotebook } from "@/lib/clue-deductions";

export async function POST(req: NextRequest) {
  try {
    const adminCode = req.headers.get("x-admin-code");
    if (!verifyAdminCode(adminCode)) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }

    const body = await req.json();
    const action = String(body?.action || "");
    const supabase = getSupabaseAdmin();

    const isAutoFillOn = async () => {
      const { data: gs } = await supabase
        .from("game_state")
        .select("auto_fill_notebook")
        .eq("id", 1)
        .single();
      return gs?.auto_fill_notebook !== false;
    };

    switch (action) {
      case "adjust_coins": {
        const playerId = Number(body.playerId);
        const delta = Number(body.delta);
        const { data: player } = await supabase
          .from("players")
          .select("id, role_name, coins")
          .eq("id", playerId)
          .single();
        if (!player) {
          return NextResponse.json({ error: "Jugador no encontrado." }, { status: 404 });
        }
        const newCoins = Math.max(0, player.coins + delta);
        await supabase.from("players").update({ coins: newCoins }).eq("id", playerId);
        await logActivity(
          `🪙 ${player.role_name}: ${delta > 0 ? `+${delta}` : delta} ficha(s) → ahora tiene ${newCoins}.`
        );
        await bumpGameState();
        return NextResponse.json({ ok: true, coins: newCoins });
      }

      case "set_player_name": {
        const playerId = Number(body.playerId);
        const realName = String(body.realName || "").trim();
        await supabase
          .from("players")
          .update({ player_real_name: realName })
          .eq("id", playerId);
        await bumpGameState();
        return NextResponse.json({ ok: true });
      }

      case "adjust_secrets": {
        const playerId = Number(body.playerId);
        const delta = Number(body.delta);
        const { data: player } = await supabase
          .from("players")
          .select("id, role_name, validated_secrets")
          .eq("id", playerId)
          .single();
        if (!player) {
          return NextResponse.json({ error: "Jugador no encontrado." }, { status: 404 });
        }
        const nextVal = Math.max(0, player.validated_secrets + delta);
        await supabase
          .from("players")
          .update({ validated_secrets: nextVal })
          .eq("id", playerId);
        await logActivity(
          `🕵️ ${player.role_name}: secretos validados → ${nextVal}.`
        );
        await bumpGameState();
        return NextResponse.json({ ok: true, validated_secrets: nextVal });
      }

      case "grant_clue": {
        const playerId = Number(body.playerId);
        const clueId = String(body.clueId || "");
        const mode = String(body.mode || "view") as "view" | "buy" | "gift";
        const deductCoins = Boolean(body.deductCoins);

        const [{ data: player }, { data: clue }] = await Promise.all([
          supabase.from("players").select("*").eq("id", playerId).single(),
          supabase.from("clues").select("*").eq("id", clueId).single(),
        ]);

        if (!player || !clue) {
          return NextResponse.json({ error: "Jugador o pista no encontrado." }, { status: 404 });
        }

        const cost = deductCoins ? (mode === "buy" ? 2 : mode === "view" ? 1 : 0) : 0;
        if (cost > 0 && player.coins < cost) {
          return NextResponse.json(
            { error: `${player.role_name} no tiene suficientes fichas (tiene ${player.coins}, cuesta ${cost}).` },
            { status: 400 }
          );
        }

        if (mode === "buy" && clue.is_bought && clue.bought_by_player_id !== playerId) {
          return NextResponse.json(
            { error: `La pista ${clueId} ya fue comprada y tachada.` },
            { status: 400 }
          );
        }

        if (mode === "buy") {
          const { data: claimed } = await supabase
            .from("clues")
            .update({ is_bought: true, bought_by_player_id: playerId })
            .eq("id", clueId)
            .eq("is_bought", false)
            .select("id")
            .maybeSingle();

          if (!claimed && clue.bought_by_player_id !== playerId) {
            return NextResponse.json(
              { error: `La pista ${clueId} ya fue comprada y tachada.` },
              { status: 409 }
            );
          }
        }

        const accessType = mode === "view" ? "viewed" : "owned";

        await supabase.from("player_clues").upsert(
          {
            player_id: playerId,
            clue_id: clueId,
            access_type: accessType,
            granted_at: new Date().toISOString(),
          },
          { onConflict: "player_id,clue_id" }
        );

        const autoFill = await isAutoFillOn();
        const { notebook: nbAfterGrant } = autoFill
          ? applyCluesToNotebook(player.notebook, [clueId])
          : { notebook: player.notebook };
        await supabase
          .from("players")
          .update({
            ...(autoFill ? { notebook: nbAfterGrant } : {}),
            ...(cost > 0 ? { coins: player.coins - cost } : {}),
          })
          .eq("id", playerId);

        const actionLabel =
          mode === "buy"
            ? "COMPRÓ y tachó"
            : mode === "view"
            ? "VIO"
            : "recibió en mano";
        await logActivity(
          `📜 ${player.role_name} ${actionLabel} la pista ${clueId} (${clue.category}${
            clue.is_humo ? " · HUMO" : ""
          })${cost > 0 ? ` [-${cost} ficha(s)]` : ""}.`
        );
        await bumpGameState();
        return NextResponse.json({ ok: true, clue });
      }

      case "grant_random_category_clue": {
        const playerId = Number(body.playerId);
        const category = String(body.category || "");
        const mode = String(body.mode || "view") as "view" | "buy";
        const deductCoins = Boolean(body.deductCoins);

        const [{ data: player }, { data: categoryClues }, { data: existing }] =
          await Promise.all([
            supabase.from("players").select("*").eq("id", playerId).single(),
            supabase
              .from("clues")
              .select("*")
              .eq("source", "ventanilla")
              .eq("category", category)
              .eq("is_bought", false),
            supabase
              .from("player_clues")
              .select("clue_id")
              .eq("player_id", playerId),
          ]);

        if (!player) {
          return NextResponse.json({ error: "Jugador no encontrado." }, { status: 404 });
        }

        const cost = deductCoins ? (mode === "buy" ? 2 : 1) : 0;
        if (cost > 0 && player.coins < cost) {
          return NextResponse.json(
            { error: `${player.role_name} no tiene suficientes fichas (tiene ${player.coins}, cuesta ${cost}).` },
            { status: 400 }
          );
        }

        const seenSet = new Set((existing || []).map((e) => e.clue_id));
        const pool = (categoryClues || []).filter((c) => !seenSet.has(c.id));

        if (pool.length === 0) {
          return NextResponse.json(
            { error: `No quedan pistas nuevas disponibles en la categoría ${category} para ${player.role_name}.` },
            { status: 400 }
          );
        }

        const chosen = pool[Math.floor(Math.random() * pool.length)];
        const accessType = mode === "buy" ? "owned" : "viewed";

        if (mode === "buy") {
          const { data: claimed } = await supabase
            .from("clues")
            .update({ is_bought: true, bought_by_player_id: playerId })
            .eq("id", chosen.id)
            .eq("is_bought", false)
            .select("id")
            .maybeSingle();

          if (!claimed) {
            return NextResponse.json(
              { error: "Esa pista acaba de ser comprada por otro jugador. Reintenta." },
              { status: 409 }
            );
          }
        }

        await supabase.from("player_clues").upsert(
          {
            player_id: playerId,
            clue_id: chosen.id,
            access_type: accessType,
            granted_at: new Date().toISOString(),
          },
          { onConflict: "player_id,clue_id" }
        );

        const autoFill = await isAutoFillOn();
        const { notebook: nbAfterCat } = autoFill
          ? applyCluesToNotebook(player.notebook, [chosen.id])
          : { notebook: player.notebook };
        await supabase
          .from("players")
          .update({
            ...(autoFill ? { notebook: nbAfterCat } : {}),
            ...(cost > 0 ? { coins: player.coins - cost } : {}),
          })
          .eq("id", playerId);

        await logActivity(
          `🎲 ${player.role_name} ${
            mode === "buy" ? "COMPRÓ (azar)" : "VIO (azar)"
          } en ${category} → ${chosen.id}${chosen.is_humo ? " (HUMO)" : ""}${
            cost > 0 ? ` [-${cost} ficha(s)]` : ""
          }.`
        );
        await bumpGameState();
        return NextResponse.json({ ok: true, clue: chosen });
      }

      case "grant_random_victim_clue": {
        const playerId = Number(body.playerId);
        const deductCoins = Boolean(body.deductCoins);

        const [{ data: player }, { data: victimClues }, { data: existing }] =
          await Promise.all([
            supabase.from("players").select("*").eq("id", playerId).single(),
            supabase.from("clues").select("*").eq("in_victim_folder", true),
            supabase
              .from("player_clues")
              .select("clue_id")
              .eq("player_id", playerId),
          ]);

        if (!player) {
          return NextResponse.json({ error: "Jugador no encontrado." }, { status: 404 });
        }

        const cost = deductCoins ? 1 : 0;
        if (cost > 0 && player.coins < cost) {
          return NextResponse.json(
            { error: `${player.role_name} no tiene suficientes fichas.` },
            { status: 400 }
          );
        }

        const seenSet = new Set((existing || []).map((e) => e.clue_id));
        const pool = (victimClues || []).filter((c) => !seenSet.has(c.id));

        if (pool.length === 0) {
          return NextResponse.json(
            { error: "No quedan pistas nuevas en el Expediente de Víctima para este jugador." },
            { status: 400 }
          );
        }

        const chosen = pool[Math.floor(Math.random() * pool.length)];
        await supabase.from("player_clues").upsert(
          {
            player_id: playerId,
            clue_id: chosen.id,
            access_type: "viewed",
            granted_at: new Date().toISOString(),
          },
          { onConflict: "player_id,clue_id" }
        );

        const autoFill = await isAutoFillOn();
        const { notebook: nbAfterVictim } = autoFill
          ? applyCluesToNotebook(player.notebook, [chosen.id])
          : { notebook: player.notebook };
        await supabase
          .from("players")
          .update({
            ...(autoFill ? { notebook: nbAfterVictim } : {}),
            ...(cost > 0 ? { coins: player.coins - cost } : {}),
          })
          .eq("id", playerId);

        await logActivity(
          `☠️ ${player.role_name} consultó el Expediente de Víctima → vio ${chosen.id}${
            cost > 0 ? " [-1 ficha]" : ""
          }.`
        );
        await bumpGameState();
        return NextResponse.json({ ok: true, clue: chosen });
      }

      case "revoke_clue": {
        const playerId = Number(body.playerId);
        const clueId = String(body.clueId || "");

        await supabase
          .from("player_clues")
          .delete()
          .eq("player_id", playerId)
          .eq("clue_id", clueId);

        // If this player had bought it, restore availability
        await supabase
          .from("clues")
          .update({ is_bought: false, bought_by_player_id: null })
          .eq("id", clueId)
          .eq("bought_by_player_id", playerId);

        await logActivity(`↩️ Retirada la pista ${clueId} del jugador #${playerId}.`);
        await bumpGameState();
        return NextResponse.json({ ok: true });
      }

      case "toggle_alive": {
        const playerId = Number(body.playerId);
        const isAlive = Boolean(body.isAlive);
        const announce = Boolean(body.announce);

        const { data: player } = await supabase
          .from("players")
          .select("*")
          .eq("id", playerId)
          .single();

        if (!player) {
          return NextResponse.json({ error: "Jugador no encontrado." }, { status: 404 });
        }

        await supabase
          .from("players")
          .update({
            is_alive: isAlive,
            died_at: isAlive ? null : new Date().toISOString(),
          })
          .eq("id", playerId);

        if (!isAlive) {
          // Move all owned clues of the victim to the Expediente de Víctima
          const { data: owned } = await supabase
            .from("player_clues")
            .select("clue_id")
            .eq("player_id", playerId)
            .eq("access_type", "owned");

          const ids = (owned || []).map((o) => o.clue_id);
          if (ids.length > 0) {
            await supabase
              .from("clues")
              .update({ in_victim_folder: true })
              .in("id", ids);
          }

          const msg = `🕯️ ¡NUEVA VÍCTIMA! ${player.role_name}${
            player.player_real_name ? ` (${player.player_real_name})` : ""
          } ha aparecido sin vida. Sus pistas ya están en el Expediente de Víctima.`;

          await logActivity(msg);
          await bumpGameState(announce ? msg : undefined);
        } else {
          await logActivity(`✨ ${player.role_name} vuelve a estar VIVO/A.`);
          await bumpGameState();
        }

        return NextResponse.json({ ok: true });
      }

      case "toggle_ability": {
        const playerId = Number(body.playerId);
        const day = Number(body.day) === 2 ? 2 : 1;
        const field = day === 1 ? "ability_used_day1" : "ability_used_day2";

        const { data: player } = await supabase
          .from("players")
          .select("*")
          .eq("id", playerId)
          .single();
        if (!player) {
          return NextResponse.json({ error: "Jugador no encontrado." }, { status: 404 });
        }

        const nextVal = !player[field];
        await supabase
          .from("players")
          .update({ [field]: nextVal })
          .eq("id", playerId);
        await bumpGameState();
        return NextResponse.json({ ok: true });
      }

      case "set_day": {
        const day = Number(body.day) === 2 ? 2 : 1;
        const resetCoins = Boolean(body.resetCoins);

        await supabase
          .from("game_state")
          .update({
            current_day: day,
            updated_at: new Date().toISOString(),
          })
          .eq("id", 1);

        if (resetCoins) {
          await supabase
            .from("players")
            .update({ coins: 4 })
            .eq("is_alive", true);
        }

        const msg =
          day === 2
            ? "Comienza el DÍA 2 en Cómpeta. Todos los invitados vivos reciben 4 fichas nuevas y recuperan su habilidad."
            : "La partida vuelve al DÍA 1.";

        await logActivity(msg);
        await bumpGameState(msg);
        return NextResponse.json({ ok: true });
      }

      case "toggle_voting": {
        const votingOpen = Boolean(body.votingOpen);
        await supabase
          .from("game_state")
          .update({
            voting_open: votingOpen,
            updated_at: new Date().toISOString(),
          })
          .eq("id", 1);

        const msg = votingOpen
          ? "⚖️ ¡VOTACIÓN FINAL ABIERTA! Entregad vuestra papeleta de acusación con los 4 ejes."
          : "🔒 Votación final cerrada.";

        await logActivity(msg);
        await bumpGameState(msg);
        return NextResponse.json({ ok: true });
      }

      case "toggle_auto_fill": {
        const enabled = Boolean(body.enabled);
        await supabase
          .from("game_state")
          .update({
            auto_fill_notebook: enabled,
            updated_at: new Date().toISOString(),
          })
          .eq("id", 1);
        await logActivity(
          `📝 Autocompletado de libretas: ${enabled ? "ACTIVADO" : "DESACTIVADO"}.`
        );
        await bumpGameState();
        return NextResponse.json({ ok: true, enabled });
      }

      case "announce": {
        const message = String(body.message || "").trim();
        await logActivity(`📢 Anuncio global: ${message || "(borrado)"}`);
        await bumpGameState(message || null);
        return NextResponse.json({ ok: true });
      }

      case "send_alert": {
        const target = body.targetPlayerId;
        const message = String(body.message || "").trim();

        if (!message) {
          return NextResponse.json(
            { error: "Escribe el mensaje de la alerta." },
            { status: 400 }
          );
        }

        if (target === "all" || !target) {
          await logActivity(`📢 Alerta a TODOS: ${message}`);
          await bumpGameState(message);
          return NextResponse.json({ ok: true });
        }

        const playerId = Number(target);
        const { data: player } = await supabase
          .from("players")
          .select("id, role_name")
          .eq("id", playerId)
          .single();

        if (!player) {
          return NextResponse.json(
            { error: "Jugador no encontrado." },
            { status: 404 }
          );
        }

        await supabase
          .from("players")
          .update({ personal_alert: message })
          .eq("id", playerId);
        await logActivity(`📩 Alerta privada a ${player.role_name}: ${message}`);
        await bumpGameState();
        return NextResponse.json({ ok: true });
      }

      case "claim_secret": {
        const thiefId = Number(body.thiefPlayerId);
        const victimId = Number(body.victimPlayerId);
        const deductCoin = Boolean(body.deductCoin);

        if (!thiefId || !victimId || thiefId === victimId) {
          return NextResponse.json(
            { error: "Elige un ladrón y una víctima distintos." },
            { status: 400 }
          );
        }

        const [{ data: thief }, { data: victim }] = await Promise.all([
          supabase.from("players").select("*").eq("id", thiefId).single(),
          supabase.from("players").select("*").eq("id", victimId).single(),
        ]);

        if (!thief || !victim) {
          return NextResponse.json(
            { error: "Jugador no encontrado." },
            { status: 404 }
          );
        }

        if (deductCoin && thief.coins < 1) {
          return NextResponse.json(
            { error: `${thief.role_name} no tiene 1 ficha para reclamar el secreto.` },
            { status: 400 }
          );
        }

        const [{ data: victimOwned }, { data: thiefExisting }] =
          await Promise.all([
            supabase
              .from("player_clues")
              .select("clue_id")
              .eq("player_id", victimId)
              .eq("access_type", "owned"),
            supabase
              .from("player_clues")
              .select("clue_id")
              .eq("player_id", thiefId),
          ]);

        const thiefSet = new Set((thiefExisting || []).map((x) => x.clue_id));
        const allVictimOwned = (victimOwned || []).map((x) => x.clue_id);
        const stealable = allVictimOwned.filter((cid) => !thiefSet.has(cid));
        const pool = stealable.length > 0 ? stealable : allVictimOwned;

        let stolenClueId: string | null = null;
        if (pool.length > 0) {
          stolenClueId = pool[Math.floor(Math.random() * pool.length)];

          // 1. Quitar de la víctima
          await supabase
            .from("player_clues")
            .delete()
            .eq("player_id", victimId)
            .eq("clue_id", stolenClueId);

          // 2. Pasar al ladrón (En mano)
          await supabase.from("player_clues").upsert(
            {
              player_id: thiefId,
              clue_id: stolenClueId,
              access_type: "owned",
              granted_at: new Date().toISOString(),
            },
            { onConflict: "player_id,clue_id" }
          );

          // 3. Si era una pista comprada, transferir propiedad
          await supabase
            .from("clues")
            .update({ bought_by_player_id: thiefId })
            .eq("id", stolenClueId)
            .eq("bought_by_player_id", victimId);
        }

        // Actualizar ladrón (+1 secreto, -1 ficha opcional, auto-libreta si activa y alerta)
        const autoFill = await isAutoFillOn();
        const { notebook: updatedThiefNb } =
          stolenClueId && autoFill
            ? applyCluesToNotebook(thief.notebook, [stolenClueId])
            : { notebook: thief.notebook };

        await supabase
          .from("players")
          .update({
            validated_secrets: thief.validated_secrets + 1,
            coins: deductCoin ? thief.coins - 1 : thief.coins,
            notebook: updatedThiefNb,
            personal_alert: stolenClueId
              ? `¡Secreto validado! Le has robado la pista ${stolenClueId} a ${victim.role_name}.`
              : `¡Secreto validado! (+1 punto, aunque ${victim.role_name} no tenía pistas en mano para robar).`,
          })
          .eq("id", thiefId);

        // Avisar a la víctima
        await supabase
          .from("players")
          .update({
            personal_alert: stolenClueId
              ? `¡Han destapado tu secreto personal! Has perdido la pista ${stolenClueId}.`
              : `¡Han destapado tu secreto personal!`,
          })
          .eq("id", victimId);

        await logActivity(
          `🕵️ ${thief.role_name} destapó el secreto de ${victim.role_name}${
            stolenClueId ? ` y le robó la pista ${stolenClueId}` : ""
          }${deductCoin ? " [-1 ficha]" : ""}.`
        );
        await bumpGameState();

        return NextResponse.json({ ok: true, stolenClueId });
      }

      case "bulk_coins": {
        const delta = body.delta !== undefined ? Number(body.delta) : null;
        const setExact =
          body.setExact !== undefined ? Number(body.setExact) : null;

        const { data: alivePlayers } = await supabase
          .from("players")
          .select("id, coins")
          .eq("is_alive", true);

        if (setExact !== null && !Number.isNaN(setExact)) {
          const val = Math.max(0, setExact);
          await supabase
            .from("players")
            .update({ coins: val })
            .eq("is_alive", true);
          await logActivity(
            `🪙 Acción masiva: todos los vivos fijados a ${val} fichas.`
          );
        } else if (delta !== null && !Number.isNaN(delta)) {
          await Promise.all(
            (alivePlayers || []).map((p) =>
              supabase
                .from("players")
                .update({ coins: Math.max(0, p.coins + delta) })
                .eq("id", p.id)
            )
          );
          await logActivity(
            `🪙 Acción masiva: ${
              delta > 0 ? `+${delta}` : delta
            } ficha(s) a todos los vivos.`
          );
        }

        await bumpGameState();
        return NextResponse.json({ ok: true });
      }

      case "bulk_reset_abilities": {
        const day = Number(body.day) === 2 ? 2 : 1;
        const field = day === 1 ? "ability_used_day1" : "ability_used_day2";
        await supabase
          .from("players")
          .update({ [field]: false })
          .eq("is_alive", true);
        await logActivity(
          `✨ Acción masiva: habilidades del Día ${day} restauradas a todos los vivos.`
        );
        await bumpGameState();
        return NextResponse.json({ ok: true });
      }

      case "create_clue": {
        const text = String(body.text || "").trim();
        const category = String(body.category || "Sospechoso");
        const isHumo = Boolean(body.isHumo);
        const assignToPlayerId = body.assignToPlayerId
          ? Number(body.assignToPlayerId)
          : null;

        if (!text) {
          return NextResponse.json(
            { error: "Escribe el texto de la pista o rumor." },
            { status: 400 }
          );
        }

        const customId = `E-${Math.floor(100 + Math.random() * 900)}`;
        const { error: insertErr } = await supabase.from("clues").insert({
          id: customId,
          source: "ventanilla",
          category,
          is_humo: isHumo,
          text,
          is_bought: false,
          in_victim_folder: false,
        });

        if (insertErr) {
          return NextResponse.json(
            { error: "No se pudo crear la pista." },
            { status: 500 }
          );
        }

        if (assignToPlayerId) {
          await supabase.from("player_clues").upsert(
            {
              player_id: assignToPlayerId,
              clue_id: customId,
              access_type: "owned",
              granted_at: new Date().toISOString(),
            },
            { onConflict: "player_id,clue_id" }
          );
        }

        await logActivity(
          `✍️ Creada pista extra ${customId} (${category}${
            isHumo ? " · HUMO" : ""
          })${assignToPlayerId ? ` y enviada al jugador #${assignToPlayerId}` : ""}.`
        );
        await bumpGameState();
        return NextResponse.json({ ok: true, id: customId });
      }

      case "update_clue": {
        const clueId = String(body.clueId || "");
        const text = String(body.text || "").trim();
        const isHumo = Boolean(body.isHumo);

        if (!clueId || !text) {
          return NextResponse.json(
            { error: "Falta el ID o texto de la pista." },
            { status: 400 }
          );
        }

        await supabase
          .from("clues")
          .update({ text, is_humo: isHumo })
          .eq("id", clueId);

        await logActivity(`✏️ Editada la pista ${clueId}.`);
        await bumpGameState();
        return NextResponse.json({ ok: true });
      }

      case "delete_clue": {
        const clueId = String(body.clueId || "");
        if (!clueId.startsWith("E-")) {
          return NextResponse.json(
            { error: "Solo se pueden eliminar pistas extra creadas manualmente (E-XXX)." },
            { status: 400 }
          );
        }
        await supabase.from("clues").delete().eq("id", clueId);
        await logActivity(`🗑️ Eliminada pista extra ${clueId}.`);
        await bumpGameState();
        return NextResponse.json({ ok: true });
      }

      case "reset_game": {
        // 1. Delete custom clues (E-*)
        await supabase.from("clues").delete().like("id", "E-%");

        // 2. Reset all standard clues
        await supabase
          .from("clues")
          .update({
            is_bought: false,
            bought_by_player_id: null,
            in_victim_folder: false,
          })
          .neq("id", "");

        // 3. Reset player_clues to initial 20 assignments
        await supabase.from("player_clues").delete().gt("id", 0);
        const initialAssignments = [
          { player_id: 1, clue_id: "I-01", access_type: "owned" },
          { player_id: 1, clue_id: "I-02", access_type: "owned" },
          { player_id: 2, clue_id: "I-03", access_type: "owned" },
          { player_id: 2, clue_id: "I-04", access_type: "owned" },
          { player_id: 3, clue_id: "I-05", access_type: "owned" },
          { player_id: 3, clue_id: "I-06", access_type: "owned" },
          { player_id: 4, clue_id: "I-07", access_type: "owned" },
          { player_id: 4, clue_id: "I-08", access_type: "owned" },
          { player_id: 5, clue_id: "I-09", access_type: "owned" },
          { player_id: 5, clue_id: "I-10", access_type: "owned" },
          { player_id: 6, clue_id: "I-11", access_type: "owned" },
          { player_id: 6, clue_id: "I-12", access_type: "owned" },
          { player_id: 7, clue_id: "I-13", access_type: "owned" },
          { player_id: 7, clue_id: "I-14", access_type: "owned" },
          { player_id: 8, clue_id: "I-15", access_type: "owned" },
          { player_id: 8, clue_id: "I-16", access_type: "owned" },
          { player_id: 9, clue_id: "I-17", access_type: "owned" },
          { player_id: 9, clue_id: "I-18", access_type: "owned" },
          { player_id: 10, clue_id: "I-19", access_type: "owned" },
          { player_id: 10, clue_id: "I-20", access_type: "owned" },
        ];
        await supabase.from("player_clues").insert(initialAssignments);

        // 4. Reset players completely (including test real names)
        await supabase
          .from("players")
          .update({
            player_real_name: "",
            coins: 4,
            ability_used_day1: false,
            ability_used_day2: false,
            is_alive: true,
            died_at: null,
            validated_secrets: 0,
            personal_alert: null,
            notebook: {},
            accusation: null,
          })
          .gt("id", 0);

        // 5. Reset game_state and activity_log
        await supabase.from("activity_log").delete().gt("id", 0);
        await supabase
          .from("game_state")
          .update({
            current_day: 1,
            voting_open: false,
            last_announcement:
              "¡Bienvenidos a la casa rural de Cómpeta! El anfitrión ha aparecido muerto en el Salón tras los petardos.",
            updated_at: new Date().toISOString(),
          })
          .eq("id", 1);

        await logActivity("🔄 Partida reiniciada a cero (Día 1, 5 fichas, pistas iniciales).");
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json(
          { error: `Acción no soportada: ${action}` },
          { status: 400 }
        );
    }
  } catch (err) {
    console.error("Admin action error:", err);
    return NextResponse.json(
      { error: "Error ejecutando acción de árbitro." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import {
  bumpGameState,
  getSupabaseAdmin,
  logActivity,
} from "@/lib/supabase-admin";
import { applyCluesToNotebook } from "@/lib/clue-deductions";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body?.code || "").trim().toUpperCase();
    const mode = String(body?.mode || "view") as "view" | "upgrade" | "victim";
    const category = String(body?.category || "");
    const clueId = String(body?.clueId || "");

    if (!code) {
      return NextResponse.json({ error: "Falta tu código." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: player } = await supabase
      .from("players")
      .select("*")
      .ilike("code", code)
      .maybeSingle();

    if (!player) {
      return NextResponse.json(
        { error: "Personaje no encontrado." },
        { status: 404 }
      );
    }

    if (!player.is_alive) {
      return NextResponse.json(
        { error: "Los invitados eliminados no pueden usar la ventanilla." },
        { status: 403 }
      );
    }

    // MODO UPGRADE: comprar y tachar (+1 ficha) una pista ya vista — ATÓMICO
    if (mode === "upgrade") {
      if (!clueId) {
        return NextResponse.json({ error: "Falta la pista." }, { status: 400 });
      }
      if (player.coins < 1) {
        return NextResponse.json(
          { error: "Necesitas 1 ficha extra para comprar y tachar esta pista." },
          { status: 400 }
        );
      }

      const [{ data: clue }, { data: rel }] = await Promise.all([
        supabase.from("clues").select("*").eq("id", clueId).single(),
        supabase
          .from("player_clues")
          .select("*")
          .eq("player_id", player.id)
          .eq("clue_id", clueId)
          .maybeSingle(),
      ]);

      if (!clue || !rel) {
        return NextResponse.json(
          { error: "Primero debes haber visto esta pista." },
          { status: 400 }
        );
      }

      if (clue.source !== "ventanilla") {
        return NextResponse.json(
          { error: "Solo se pueden comprar y tachar pistas de ventanilla." },
          { status: 400 }
        );
      }

      // 1. Bloqueo atómico de la ficha (evita doble pulsación)
      const { data: coinLock } = await supabase
        .from("players")
        .update({ coins: player.coins - 1 })
        .eq("id", player.id)
        .eq("coins", player.coins)
        .gte("coins", 1)
        .select("coins")
        .maybeSingle();

      if (!coinLock) {
        return NextResponse.json(
          { error: "Operación en curso. Espera un segundo y vuelve a intentarlo." },
          { status: 409 }
        );
      }

      // 2. Bloqueo atómico de la pista (solo 1 jugador puede comprar is_bought=false)
      const { data: claimedClue } = await supabase
        .from("clues")
        .update({ is_bought: true, bought_by_player_id: player.id })
        .eq("id", clueId)
        .eq("is_bought", false)
        .select("id")
        .maybeSingle();

      if (!claimedClue) {
        // Reembolsar la ficha si otro invitado se adelantó en el mismo milisegundo
        await supabase
          .from("players")
          .update({ coins: coinLock.coins + 1 })
          .eq("id", player.id);

        return NextResponse.json(
          {
            error:
              "Otro invitado acaba de comprar y tachar esta pista antes que tú.",
          },
          { status: 409 }
        );
      }

      await supabase
        .from("player_clues")
        .update({ access_type: "owned" })
        .eq("player_id", player.id)
        .eq("clue_id", clueId);

      await logActivity(
        `🏷️ ${player.role_name} COMPRÓ y tachó la pista ${clueId} (${clue.category}) [-1 ficha extra].`
      );
      await bumpGameState();

      return NextResponse.json({
        ok: true,
        upgraded: true,
        clueId,
        coins: coinLock.coins,
      });
    }

    // MODO VIEW / VICTIM: 1 ficha — ATÓMICO
    const cost = 1;
    if (player.coins < cost) {
      return NextResponse.json(
        {
          error: `No tienes suficientes fichas (tienes ${player.coins}, cuesta 1).`,
        },
        { status: 400 }
      );
    }

    const { data: existing } = await supabase
      .from("player_clues")
      .select("clue_id")
      .eq("player_id", player.id);
    const seenSet = new Set((existing || []).map((e) => e.clue_id));

    let pool: Array<{
      id: string;
      source: string;
      category: string;
      text: string;
      is_humo: boolean;
    }> = [];

    if (mode === "victim") {
      const { data: victimClues } = await supabase
        .from("clues")
        .select("id, source, category, text, is_humo")
        .eq("in_victim_folder", true);
      pool = (victimClues || []).filter((c) => !seenSet.has(c.id));
    } else {
      if (!["Arma", "Sitio", "Móvil", "Sospechoso"].includes(category)) {
        return NextResponse.json(
          { error: "Elige una categoría válida." },
          { status: 400 }
        );
      }
      const { data: catClues } = await supabase
        .from("clues")
        .select("id, source, category, text, is_humo")
        .eq("source", "ventanilla")
        .eq("category", category)
        .eq("is_bought", false);
      pool = (catClues || []).filter((c) => !seenSet.has(c.id));
    }

    if (pool.length === 0) {
      return NextResponse.json(
        {
          error:
            mode === "victim"
              ? "Ya has visto todas las pistas disponibles en el Expediente de Víctima."
              : `No quedan pistas nuevas disponibles en ${category} para ti.`,
        },
        { status: 400 }
      );
    }

    // Bloqueo atómico de la ficha antes de entregar la pista (evita doble gasto)
    const { data: coinLock } = await supabase
      .from("players")
      .update({ coins: player.coins - cost })
      .eq("id", player.id)
      .eq("coins", player.coins)
      .gte("coins", cost)
      .select("coins")
      .maybeSingle();

    if (!coinLock) {
      return NextResponse.json(
        { error: "Ya hay una petición en curso. Espera un segundo." },
        { status: 409 }
      );
    }

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const accessType = "viewed";

    await supabase.from("player_clues").upsert(
      {
        player_id: player.id,
        clue_id: chosen.id,
        access_type: accessType,
        granted_at: new Date().toISOString(),
      },
      { onConflict: "player_id,clue_id" }
    );

    const { data: gs } = await supabase
      .from("game_state")
      .select("auto_fill_notebook")
      .eq("id", 1)
      .single();
    const autoFillEnabled = gs?.auto_fill_notebook !== false;

    const { notebook: updatedNotebook, changesCount } = autoFillEnabled
      ? applyCluesToNotebook(player.notebook, [chosen.id])
      : { notebook: player.notebook, changesCount: 0 };

    if (autoFillEnabled && changesCount > 0) {
      await supabase
        .from("players")
        .update({ notebook: updatedNotebook })
        .eq("id", player.id);
    }

    const label =
      mode === "victim"
        ? "consultó el Expediente de Víctima"
        : `VIO en ${category}`;

    await logActivity(
      `📱 ${player.role_name} ${label} → ${chosen.id} [-1 ficha].`
    );
    await bumpGameState();

    return NextResponse.json({
      ok: true,
      clue: {
        id: chosen.id,
        source: chosen.source,
        category: chosen.category,
        text: chosen.text,
        is_bought: false,
        access_type: accessType,
      },
      coins: coinLock.coins,
      notebook: updatedNotebook,
      autoApplied: changesCount,
    });
  } catch (err) {
    console.error("Self-service ventanilla error:", err);
    return NextResponse.json(
      { error: "Error procesando tu petición en ventanilla." },
      { status: 500 }
    );
  }
}

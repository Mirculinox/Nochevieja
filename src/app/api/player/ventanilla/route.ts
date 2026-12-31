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
    const mode = String(body?.mode || "view") as "view" | "buy" | "victim";
    const category = String(body?.category || "");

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
        { error: "Los invitados eliminados no pueden pedir pistas." },
        { status: 403 }
      );
    }

    const cost = mode === "buy" ? 2 : 1;
    if (player.coins < cost) {
      return NextResponse.json(
        {
          error: `No tienes suficientes fichas (tienes ${player.coins}, cuesta ${cost}).`,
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

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const accessType = mode === "buy" ? "owned" : "viewed";

    await supabase.from("player_clues").upsert(
      {
        player_id: player.id,
        clue_id: chosen.id,
        access_type: accessType,
        granted_at: new Date().toISOString(),
      },
      { onConflict: "player_id,clue_id" }
    );

    if (mode === "buy") {
      await supabase
        .from("clues")
        .update({ is_bought: true, bought_by_player_id: player.id })
        .eq("id", chosen.id);
    }

    const { notebook: updatedNotebook, changesCount } = applyCluesToNotebook(
      player.notebook,
      [chosen.id]
    );
    const nextCoins = player.coins - cost;

    await supabase
      .from("players")
      .update({ coins: nextCoins, notebook: updatedNotebook })
      .eq("id", player.id);

    const label =
      mode === "buy"
        ? `COMPRÓ y tachó en ${category}`
        : mode === "victim"
        ? "consultó el Expediente de Víctima"
        : `VIO en ${category}`;

    await logActivity(
      `📱 ${player.role_name} ${label} → ${chosen.id} [-${cost} ficha(s)].`
    );
    await bumpGameState();

    return NextResponse.json({
      ok: true,
      clue: {
        id: chosen.id,
        source: chosen.source,
        category: chosen.category,
        text: chosen.text,
        access_type: accessType,
      },
      coins: nextCoins,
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

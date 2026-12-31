import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const code = (req.nextUrl.searchParams.get("code") || "").trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "Falta el código." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();

    const [{ data: gameState, error: gsError }, { data: player, error: pError }] =
      await Promise.all([
        supabase.from("game_state").select("*").eq("id", 1).single(),
        supabase.from("players").select("*").ilike("code", code).maybeSingle(),
      ]);

    if (gsError || !gameState) {
      return NextResponse.json(
        { error: "No se pudo cargar el estado de la partida." },
        { status: 500 }
      );
    }

    if (pError || !player) {
      return NextResponse.json(
        { error: "Personaje no encontrado." },
        { status: 404 }
      );
    }

    const [
      { data: playerClues },
      { data: roster },
      { data: openVentanilla },
      { data: victimClues },
    ] = await Promise.all([
      supabase
        .from("player_clues")
        .select("access_type, granted_at, clues(id, source, category, text, is_bought)")
        .eq("player_id", player.id)
        .order("granted_at", { ascending: false }),
      supabase
        .from("players")
        .select("id, role_name, player_real_name, is_alive")
        .order("id", { ascending: true }),
      supabase
        .from("clues")
        .select("id, category")
        .eq("source", "ventanilla")
        .eq("is_bought", false),
      supabase
        .from("clues")
        .select("id")
        .eq("in_victim_folder", true),
    ]);

    const clues = (playerClues || [])
      .map((row) => {
        const c = Array.isArray(row.clues) ? row.clues[0] : row.clues;
        if (!c) return null;
        return {
          id: c.id,
          source: c.source,
          category: c.category,
          text: c.text,
          is_bought: c.is_bought,
          access_type: row.access_type,
          granted_at: row.granted_at,
        };
      })
      .filter(Boolean);

    const seenSet = new Set(clues.map((c) => c!.id));
    const availableByCategory: Record<string, number> = {
      Arma: 0,
      Sitio: 0,
      Móvil: 0,
      Sospechoso: 0,
    };
    for (const c of openVentanilla || []) {
      if (!seenSet.has(c.id) && c.category in availableByCategory) {
        availableByCategory[c.category]++;
      }
    }
    const availableVictimClues = (victimClues || []).filter(
      (c) => !seenSet.has(c.id)
    ).length;

    return NextResponse.json({
      gameState,
      player: {
        ...player,
        accusation: player.accusation
          ? { submitted_at: player.accusation.submitted_at }
          : null,
        clues,
      },
      roster: roster || [],
      victimCluesCount: availableVictimClues,
      availableByCategory,
    });
  } catch (err) {
    console.error("Player fetch error:", err);
    return NextResponse.json(
      { error: "Error cargando tu expediente." },
      { status: 500 }
    );
  }
}

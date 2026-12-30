import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, verifyAdminCode } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const adminCode = req.headers.get("x-admin-code");
    if (!verifyAdminCode(adminCode)) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }

    const supabase = getSupabaseAdmin();

    const [
      { data: gameState },
      { data: players },
      { data: clues },
      { data: playerClues },
      { data: activityLog },
    ] = await Promise.all([
      supabase.from("game_state").select("*").eq("id", 1).single(),
      supabase.from("players").select("*").order("id", { ascending: true }),
      supabase.from("clues").select("*").order("id", { ascending: true }),
      supabase
        .from("player_clues")
        .select("player_id, clue_id, access_type, granted_at")
        .order("granted_at", { ascending: false }),
      supabase
        .from("activity_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

    const clueMap = new Map((clues || []).map((c) => [c.id, c]));

    const playersWithClues = (players || []).map((p) => {
      const assigned = (playerClues || [])
        .filter((pc) => pc.player_id === p.id)
        .map((pc) => {
          const c = clueMap.get(pc.clue_id);
          if (!c) return null;
          return {
            ...c,
            access_type: pc.access_type,
            granted_at: pc.granted_at,
          };
        })
        .filter(Boolean);

      return {
        ...p,
        clues: assigned,
      };
    });

    return NextResponse.json({
      gameState,
      players: playersWithClues,
      clues: clues || [],
      activityLog: activityLog || [],
    });
  } catch (err) {
    console.error("Admin state error:", err);
    return NextResponse.json(
      { error: "Error cargando el panel de árbitro." },
      { status: 500 }
    );
  }
}

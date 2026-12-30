import { NextRequest, NextResponse } from "next/server";
import {
  bumpGameState,
  getSupabaseAdmin,
  logActivity,
} from "@/lib/supabase-admin";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body?.code || "").trim().toUpperCase();
    const suspect = String(body?.suspect || "").trim();
    const weapon = String(body?.weapon || "").trim();
    const site = String(body?.site || "").trim();
    const motive = String(body?.motive || "").trim();

    if (!code || !suspect || !weapon || !site || !motive) {
      return NextResponse.json(
        { error: "Debes completar los 4 ejes de la acusación." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const [{ data: gs }, { data: player }] = await Promise.all([
      supabase.from("game_state").select("voting_open").eq("id", 1).single(),
      supabase.from("players").select("*").ilike("code", code).maybeSingle(),
    ]);

    if (!gs || !player) {
      return NextResponse.json({ error: "No encontrado." }, { status: 404 });
    }

    if (!gs.voting_open) {
      return NextResponse.json(
        { error: "La votación final aún no está abierta por los árbitros." },
        { status: 403 }
      );
    }

    if (!player.is_alive) {
      return NextResponse.json(
        { error: "Los jugadores eliminados no pueden votar." },
        { status: 403 }
      );
    }

    const accusation = {
      suspect,
      weapon,
      site,
      motive,
      submitted_at: new Date().toISOString(),
    };

    await supabase
      .from("players")
      .update({ accusation })
      .eq("id", player.id);

    await logActivity(
      `🗳️ ${player.role_name}${
        player.player_real_name ? ` (${player.player_real_name})` : ""
      } ha entregado su papeleta de acusación final.`
    );
    await bumpGameState();

    return NextResponse.json({ ok: true, accusation });
  } catch (err) {
    console.error("Accusation error:", err);
    return NextResponse.json({ error: "Error interno." }, { status: 500 });
  }
}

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

    if (!code) {
      return NextResponse.json({ error: "Falta el código." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const [{ data: gs }, { data: player }] = await Promise.all([
      supabase.from("game_state").select("current_day").eq("id", 1).single(),
      supabase.from("players").select("*").ilike("code", code).maybeSingle(),
    ]);

    if (!gs || !player) {
      return NextResponse.json({ error: "No encontrado." }, { status: 404 });
    }

    if (!player.is_alive) {
      return NextResponse.json(
        { error: "Los jugadores eliminados no pueden usar su habilidad." },
        { status: 403 }
      );
    }

    const field = gs.current_day === 1 ? "ability_used_day1" : "ability_used_day2";
    const nextValue = !player[field];

    await supabase
      .from("players")
      .update({ [field]: nextValue })
      .eq("id", player.id);

    await logActivity(
      `${player.role_name} marcó su habilidad (${player.ability_name}) como ${
        nextValue ? "USADA" : "DISPONIBLE"
      } en el Día ${gs.current_day}.`
    );
    await bumpGameState();

    return NextResponse.json({ ok: true, used: nextValue });
  } catch (err) {
    console.error("Ability toggle error:", err);
    return NextResponse.json({ error: "Error interno." }, { status: 500 });
  }
}

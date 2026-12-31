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
    const realName = String(body?.realName || "").trim().slice(0, 40);

    if (!code || !realName) {
      return NextResponse.json(
        { error: "Escribe tu nombre para continuar." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: player, error } = await supabase
      .from("players")
      .update({ player_real_name: realName })
      .ilike("code", code)
      .select("id, role_name, player_real_name")
      .maybeSingle();

    if (error || !player) {
      return NextResponse.json(
        { error: "No se pudo guardar tu nombre." },
        { status: 500 }
      );
    }

    await logActivity(`👤 ${realName} ha entrado como ${player.role_name}.`);
    await bumpGameState();

    return NextResponse.json({ ok: true, player_real_name: realName });
  } catch (err) {
    console.error("Save name error:", err);
    return NextResponse.json({ error: "Error interno." }, { status: 500 });
  }
}

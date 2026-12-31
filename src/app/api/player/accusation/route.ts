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
        { error: "Debes completar los 4 ejes de tu declaración." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: player } = await supabase
      .from("players")
      .select("*")
      .ilike("code", code)
      .maybeSingle();

    if (!player) {
      return NextResponse.json({ error: "No encontrado." }, { status: 404 });
    }

    if (!player.is_alive) {
      return NextResponse.json(
        { error: "Los invitados eliminados no pueden presentar declaración." },
        { status: 403 }
      );
    }

    if (player.accusation) {
      return NextResponse.json(
        {
          error:
            "Ya entregaste tu declaración definitiva. No se puede modificar.",
        },
        { status: 409 }
      );
    }

    const accusation = {
      suspect,
      weapon,
      site,
      motive,
      submitted_at: new Date().toISOString(),
    };

    // Guardado atómico: solo se escribe si accusation sigue siendo NULL
    const { data: saved } = await supabase
      .from("players")
      .update({ accusation })
      .eq("id", player.id)
      .is("accusation", null)
      .select("id")
      .maybeSingle();

    if (!saved) {
      return NextResponse.json(
        {
          error:
            "Ya entregaste tu declaración definitiva. No se puede modificar.",
        },
        { status: 409 }
      );
    }

    await logActivity(
      `⚖️ ${player.role_name}${
        player.player_real_name ? ` (${player.player_real_name})` : ""
      } ha sellado su Declaración Final.`
    );
    await bumpGameState();

    return NextResponse.json({ ok: true, submitted_at: accusation.submitted_at });
  } catch (err) {
    console.error("Declaration error:", err);
    return NextResponse.json({ error: "Error interno." }, { status: 500 });
  }
}

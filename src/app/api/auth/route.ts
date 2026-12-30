import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, verifyAdminCode } from "@/lib/supabase-admin";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawCode = String(body?.code || "").trim().toUpperCase();

    if (!rawCode) {
      return NextResponse.json(
        { error: "Introduce tu código de invitación." },
        { status: 400 }
      );
    }

    if (verifyAdminCode(rawCode)) {
      return NextResponse.json({ role: "admin", code: rawCode });
    }

    const supabase = getSupabaseAdmin();
    const { data: player, error } = await supabase
      .from("players")
      .select("id, code, role_name")
      .ilike("code", rawCode)
      .maybeSingle();

    if (error) {
      console.error("Supabase auth query error:", error);
      return NextResponse.json(
        { error: `Error Supabase: ${error.message}` },
        { status: 500 }
      );
    }

    if (!player) {
      return NextResponse.json(
        { error: "Código no reconocido. Revisa tu sobre o pregunta a los árbitros." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      role: "player",
      code: player.code,
      role_name: player.role_name,
    });
  } catch (err) {
    console.error("Auth error:", err);
    const msg = err instanceof Error ? err.message : "Error interno del servidor.";
    return NextResponse.json(
      { error: msg },
      { status: 500 }
    );
  }
}

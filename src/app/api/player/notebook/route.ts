import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body?.code || "").trim().toUpperCase();
    const notebook = body?.notebook;

    if (!code || typeof notebook !== "object" || notebook === null) {
      return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("players")
      .update({ notebook })
      .ilike("code", code);

    if (error) {
      return NextResponse.json(
        { error: "No se pudo guardar la libreta." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Notebook save error:", err);
    return NextResponse.json({ error: "Error interno." }, { status: 500 });
  }
}

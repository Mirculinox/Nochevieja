import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body?.code || "").trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "Falta código." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    await supabase
      .from("players")
      .update({ personal_alert: null })
      .ilike("code", code);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error interno." }, { status: 500 });
  }
}

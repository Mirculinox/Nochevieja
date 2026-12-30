import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const adminCode = process.env.ADMIN_CODE || "";

  const envCheck = {
    NEXT_PUBLIC_SUPABASE_URL: url
      ? url.startsWith("https://")
        ? "OK"
        : "FORMATO_INCORRECTO (debe empezar por https://)"
      : "FALTA",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: anon ? "OK" : "FALTA",
    SUPABASE_SERVICE_ROLE_KEY: service ? "OK" : "FALTA",
    ADMIN_CODE: adminCode ? "OK" : "USANDO_DEFECTO (COMPETA-ADMIN)",
  };

  try {
    const supabase = getSupabaseAdmin();
    const { count, error } = await supabase
      .from("players")
      .select("id", { count: "exact", head: true });

    if (error) {
      return NextResponse.json(
        { ok: false, envCheck, dbError: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      envCheck,
      playersCount: count ?? 0,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        envCheck,
        dbError: err instanceof Error ? err.message : "Error desconocido",
      },
      { status: 500 }
    );
  }
}

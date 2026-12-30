import { createClient } from "@supabase/supabase-js";

export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Faltan variables de entorno NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY"
    );
  }

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function verifyAdminCode(code: string | null | undefined): boolean {
  const expected = (process.env.ADMIN_CODE || "COMPETA-ADMIN").trim().toUpperCase();
  const provided = (code || "").trim().toUpperCase();
  return provided.length > 0 && provided === expected;
}

export async function bumpGameState(announcement?: string | null) {
  const supabase = getSupabaseAdmin();
  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (announcement !== undefined) {
    updatePayload.last_announcement = announcement;
  }
  await supabase.from("game_state").update(updatePayload).eq("id", 1);
}

export async function logActivity(message: string) {
  const supabase = getSupabaseAdmin();
  await supabase.from("activity_log").insert({ message });
}

import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getAdminSession() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return null;

  const { data: adminRecord, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id, enabled")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (adminError || !adminRecord?.enabled) return null;
  return { supabase, user: userData.user };
}

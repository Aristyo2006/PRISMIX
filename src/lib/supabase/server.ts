import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getPublicSupabaseConfig } from "@/lib/env";

export async function getSupabaseServerClient(): Promise<SupabaseClient | null> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg) return null;

  const cookieStore = await cookies();

  return createServerClient(cfg.url, cfg.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where setting cookies is not permitted;
          // middleware handles session cookie refreshes on navigation.
        }
      },
    },
  });
}

export async function getAuthenticatedSession(): Promise<{
  supabase: SupabaseClient | null;
  user: User | null;
  configured: boolean;
}> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return { supabase: null, user: null, configured: false };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { supabase, user: null, configured: true };
  }

  return { supabase, user, configured: true };
}

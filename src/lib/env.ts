export interface PublicSupabaseConfig {
  url: string;
  anonKey: string;
  appUrl: string;
}

export function getPublicSupabaseConfig(): PublicSupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) {
    return null;
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
  } catch {
    return null;
  }

  return {
    url: url.replace(/\/+$/, ""),
    anonKey,
    appUrl: (process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, ""),
  };
}

export function isSupabaseConfigured(): boolean {
  return getPublicSupabaseConfig() !== null;
}

export function isServiceRoleConfigured(): boolean {
  return Boolean(
    getPublicSupabaseConfig() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

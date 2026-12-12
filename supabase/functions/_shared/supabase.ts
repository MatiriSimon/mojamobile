// Deno resolves npm: specifiers; ESLint's Node resolver does not.

// eslint-disable-next-line import/no-unresolved
import { createClient } from "npm:@supabase/supabase-js@2";

function getDefaultKey(keysName: string, legacyName: string) {
  const keysValue = Deno.env.get(keysName);
  if (keysValue !== undefined) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(keysValue);
    } catch {
      throw new Error(`Supabase ${keysName} configuration is invalid`);
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error(`Supabase ${keysName} configuration is invalid`);
    }
    const defaultKey = (parsed as Record<string, unknown>).default;
    if (typeof defaultKey !== "string" || !defaultKey) {
      throw new Error(`Supabase ${keysName} has no default key`);
    }
    return defaultKey;
  }

  const legacyKey = Deno.env.get(legacyName);
  if (!legacyKey) throw new Error(`Supabase ${legacyName} is not configured`);
  return legacyKey;
}

export function createAdminClient() {
  const url = Deno.env.get("SUPABASE_URL");
  if (!url) throw new Error("Supabase URL is not configured");
  return createClient(url, getDefaultKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function createUserClient(req: Request) {
  const url = Deno.env.get("SUPABASE_URL");
  if (!url) throw new Error("Supabase URL is not configured");
  return createClient(
    url,
    getDefaultKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"),
    {
      global: {
        headers: { Authorization: req.headers.get("Authorization") ?? "" },
      },
    },
  );
}

export async function requireUser(req: Request) {
  const supabase = createUserClient(req);
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return { supabase, user: null };
  }

  return { supabase, user: data.user };
}
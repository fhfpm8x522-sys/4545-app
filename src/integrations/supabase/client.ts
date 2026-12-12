import { publicClientKey } from "@/lib/runtime-utils.mjs";
import { createClient } from "@supabase/supabase-js";
import { brokeredPreviewStorage } from "./previewAuthStorage";

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function createSupabaseFetch(supabaseKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    if (isNewSupabaseApiKey(supabaseKey) && headers.get("Authorization") === `Bearer ${supabaseKey}`) {
      headers.delete("Authorization");
    }
    headers.set("apikey", supabaseKey);
    return fetch(input, { ...init, headers });
  };
}

function createSupabaseClient(temporary = false) {
  const env = import.meta.env as Record<string, string | undefined>;
  const SUPABASE_URL = env["VITE_SUPABASE_URL"];
  const SUPABASE_PUBLISHABLE_KEY =
    env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    env["VITE_SUPABASE_ANON_KEY"];

  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Missing VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY");
  }
  if (SUPABASE_PUBLISHABLE_KEY.startsWith("sb_secret_")) {
    throw new Error("Refusing to expose a Supabase secret key in the browser. Use a publishable/anon key.");
  }

  publicClientKey(SUPABASE_PUBLISHABLE_KEY);
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: { fetch: createSupabaseFetch(SUPABASE_PUBLISHABLE_KEY) },
    auth: {
      storage: temporary ? undefined : brokeredPreviewStorage(),
      persistSession: !temporary,
      ...(temporary ? { storageKey: "fan-pkce" } : {}),
      // Static Pages receives the session in a URL fragment (never sent to the
      // host). Email links can be opened in a different browser; server builds
      // retain PKCE. Custom TokenHash templates use verifyOtp on confirm-email.
      flowType: !temporary && import.meta.env.VITE_STATIC_PAGES === "true" ? "implicit" : "pkce",
      autoRefreshToken: !temporary,
      detectSessionInUrl: !temporary,
    },
  });
}

let _supabase: ReturnType<typeof createSupabaseClient> | undefined;
export const supabase = new Proxy({} as ReturnType<typeof createSupabaseClient>, {
  get(_, prop, receiver) {
    if (!_supabase) _supabase = createSupabaseClient();
    return Reflect.get(_supabase, prop, receiver);
  },
});

export const temporaryLoginAuth = () => createSupabaseClient(true).auth;

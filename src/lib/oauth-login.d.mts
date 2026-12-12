import type { SupabaseClient } from "@supabase/supabase-js";
export type LoginHandler = { postMessage(url: string): Promise<string> };
export function loginWithProvider(provider: "google" | "apple", webRedirect: string,
  auth: SupabaseClient["auth"], handler: LoginHandler | undefined,
  makeTemporaryAuth: () => SupabaseClient["auth"]): Promise<void>;

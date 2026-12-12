export const nativeCallback = "il.co.fan4545.app://auth/callback";

export async function loginWithProvider(provider, webRedirect, auth, handler, makeTemporaryAuth) {
  if (provider !== "google" && provider !== "apple") throw Error("Unsupported provider");
  // Keep email verification links and the existing browser login flow independent.
  if (!handler) {
    const { error } = await auth.signInWithOAuth({ provider, options: { redirectTo: webRedirect } });
    if (error) throw error;
    return;
  }
  const temporary = makeTemporaryAuth();
  const { data, error } = await temporary.signInWithOAuth({
    provider,
    options: { redirectTo: nativeCallback, skipBrowserRedirect: true },
  });
  if (error || !data?.url) throw error ?? Error("Missing login URL");
  const code = await handler.postMessage(data.url);
  if (!code) return;
  const result = await temporary.exchangeCodeForSession(code);
  if (result.error || !result.data?.session) throw result.error ?? Error("Missing session");
  const { access_token, refresh_token } = result.data.session;
  const saved = await auth.setSession({ access_token, refresh_token });
  if (saved.error) throw saved.error;
}

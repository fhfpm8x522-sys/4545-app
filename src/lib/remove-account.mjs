export async function removeAccount(api, uid, token, confirmation) {
  if (!uid || !token || confirmation !== "מחיקה") throw Error("Confirmation required");
  const batches = new Set();
  while (true) {
    const { data, error } = await api.rpc("my_removal_files", {
      p_token: token,
      p_confirmation: confirmation,
    });
    if (error || !Array.isArray(data)) throw Error("Removal not confirmed");
    if (!data.length) break;
    const marker = JSON.stringify(data);
    if (batches.has(marker)) throw Error("Storage removal incomplete");
    batches.add(marker);
    const groups = new Map();
    for (const { bucket, path } of data) {
      if (
        !["fan-public-albums", "fan-match-albums"].includes(bucket) ||
        typeof path !== "string" ||
        !path.startsWith(uid + "/") ||
        path.split("/").some((s) => s === ".." || s === "." || !s)
      )
        throw Error("Invalid photo");
      if (!groups.has(bucket)) groups.set(bucket, []);
      groups.get(bucket).push(path);
    }
    for (const [bucket, paths] of groups) {
      const result = await api.storage.from(bucket).remove(paths);
      if (result.error) throw Error("Storage removal failed");
    }
  }
  const result = await api.rpc("finish_my_removal", { p_token: token });
  if (result.error || result.data !== true) throw Error("Account removal not verified");
}

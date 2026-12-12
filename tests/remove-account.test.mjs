import test from "node:test";
import assert from "node:assert/strict";
import { removeAccount } from "../src/lib/remove-account.mjs";

const photo = { bucket: "fan-match-albums", path: "me/m/1.jpg" };
function fake(batches, failed = false) {
  const calls = [];
  return {
    calls,
    storage: {
      from: (bucket) => ({
        remove: async (paths) => {
          calls.push([bucket, paths]);
          return { error: failed };
        },
      }),
    },
    rpc: async (name, args) => {
      calls.push(name);
      assert.equal(args.p_token, "token");
      assert.equal("user_id" in args, false);
      if (name === "my_removal_files") return { data: batches.shift() ?? [] };
      assert.equal(name, "finish_my_removal");
      return { data: true };
    },
  };
}
test("requires explicit confirmation before any operation", async () => {
  const db = fake([]);
  await assert.rejects(removeAccount(db, "me", "token", ""));
  assert.deepEqual(db.calls, []);
});
test("checks storage again after removing both photo collections", async () => {
  const db = fake([[photo, { bucket: "fan-public-albums", path: "me/2.jpg" }]]);
  await removeAccount(db, "me", "token", "מחיקה");
  assert.deepEqual(db.calls, [
    "my_removal_files",
    [photo.bucket, [photo.path]],
    ["fan-public-albums", ["me/2.jpg"]],
    "my_removal_files",
    "finish_my_removal",
  ]);
});
for (const [name, db] of [
  ["wrong owner", fake([[{ ...photo, path: "other/a" }]])],
  ["wrong bucket", fake([[{ ...photo, bucket: "logos" }]])],
  ["storage error", fake([[photo]], true)],
  ["storage still contains files", fake([[photo], [photo]])],
]) {
  test("does not finalize on " + name, async () => {
    await assert.rejects(removeAccount(db, "me", "token", "מחיקה"));
    assert.ok(!db.calls.includes("finish_my_removal"));
  });
}

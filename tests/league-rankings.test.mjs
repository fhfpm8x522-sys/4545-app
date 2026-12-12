import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const data = (name) =>
  JSON.parse(readFileSync(new URL("../src/lib/" + name + ".json", import.meta.url), "utf8"));
const { rows, games, date } = data("league-rankings");
test("league rankings cover each club and do not repeat a player in one metric", () => {
  assert.equal(Object.keys(games).length, 14);
  assert.equal(new Set(rows.map((r) => r.metric + "-" + r.id)).size, rows.length);
  for (const club of Object.keys(games)) {
    for (const metric of ["goals", "assists"]) {
      const group = rows.filter((r) => r.club === club && r.metric === metric);
      assert.ok(
        group.length && group.every((x) => x.id && Number.isInteger(x.value) && x.value > 0),
      );
    }
  }
});
test("appearances cannot exceed matches actually played", () => {
  for (const p of Object.values(data("league-appearances")))
    assert.ok(p.count > 0 && p.count <= games[p.club]);
});
test("Maccabi Tel Aviv league snapshot includes tied leaders on December 12", () => {
  if (date !== "2026-12-12") return;
  const team = rows.filter((r) => r.club === "93af4c26-d4c4-4196-885c-be07000e23c5");
  assert.deepEqual(
    team.filter((r) => r.metric === "goals" && r.value >= 12).map((r) => r.name),
    ["דור פרץ"],
  );
  assert.deepEqual(
    team
      .filter((r) => r.metric === "assists" && r.value >= 3)
      .map((r) => r.name)
      .sort(),
    ["הליו וארלה", "אלעד מדמון", "אושר דוידה"].sort(),
  );
  assert.deepEqual(
    team.filter((r) => r.name.includes("טברנייר")).map((r) => r.value),
    [1, 2],
  );
});
test("standings reconcile with matches played, goals and difference", () => {
  for (const s of Object.values(data("league-rankings").standings)) {
    assert.equal(s.wins + s.draws + s.losses, s.played);
    assert.equal(s.goals_for - s.goals_against, s.goal_difference);
  }
});
test("all 14 clubs reconcile across the league", () => {
  const all = Object.values(data("league-rankings").standings);
  assert.equal(all.length, 14);
  assert.equal(new Set(all.map((row) => row.position)).size, 14);
  assert.equal(
    all.reduce((n, r) => n + r.goals_for - r.goals_against, 0),
    0,
  );
  assert.equal(
    all.reduce((n, r) => n + r.wins - r.losses, 0),
    0,
  );
});

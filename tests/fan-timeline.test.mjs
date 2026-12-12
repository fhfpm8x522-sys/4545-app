import test from "node:test";
import assert from "node:assert/strict";
import { timeline } from "../src/lib/fan-timeline.mjs";
const now = +new Date(2026, 11, 12, 11, 0);
const match = (n, status = "scheduled") => ({
  home_name: "A",
  away_name: String(n),
  home_club_id: "a",
  away_club_id: "b",
  kickoff: new Date(now + n * 60000).toISOString(),
  status,
  home_score: 1,
  away_score: 0,
});
const data = {
  club: { id: "a", name_he: "A" },
  standing: { position: 1, points: 30 },
  matches: [
    match(10),
    match(100),
    match(-2, "finished"),
    { ...match(-1, "finished"), away_score: 2 },
  ],
  chants: [],
  slots: [],
};
test("kickoff advances fixture, newest result first", () => {
  const [a, b] = timeline(data, now);
  assert.deepEqual(a.form, ["ה", "נ"]);
  assert.equal(a.points, 30);
  assert.equal(a.fixture, "A מול 10");
  assert.equal(b.fixture, "A מול 100");
  assert.equal(b.date, a.kickoff);
  assert.equal(a.line, undefined);
});
test("date override beats default at noon", () => {
  const slot = { slot_time: "12:00:00", enabled: true, chant_id: 1 };
  const entries = timeline(
    {
      ...data,
      chants: [1, 2].map((id) => ({ id, line: String(id), enabled: true })),
      slots: [slot, { ...slot, override_date: "2026-12-12", chant_id: 2 }],
    },
    now,
  );
  assert.equal(entries.find((e) => e.date === now + 3600000).line, "2");
  assert.equal(entries.at(-1).fixture, null);
});

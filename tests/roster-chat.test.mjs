import test from "node:test";
import assert from "node:assert/strict";
import { blockedChat } from "../src/lib/chat-policy.mjs";
import { isRosterPlayer } from "../src/lib/player-model.mjs";
test("match chat protects discussion while blocking abusive terms", () => {
  for (const text of [
    "בן זונה",
    "ח.ר.א",
    "מניאאאק",
    "תזדיין",
    "כוס אמא שלך",
    "FUCK",
    "שרמוטה",
    "בֶּן זוֹנָה",
  ])
    assert.ok(blockedChat(text), text);
  for (const text of [
    "אחראי להגנה",
    "איזו הזדמנות",
    "הזינוק של השוער",
    "חראם על הגול",
    "דור פרץ 42",
    "שיפוט גרוע",
  ])
    assert.ok(!blockedChat(text), text);
});
test("playing role required in roster and guesses", () => {
  for (const position of [null, "מאמן", "assistant coach", "Goalkeeper coach", "staff"])
    assert.equal(isRosterPlayer({ position }), false);
  for (const goal_position of ["Midfielders", "Defenders", "Forwards", "Goalkeepers"])
    assert.ok(isRosterPlayer({ goal_position }));
});
import { canonicalName, transliterateName } from "../src/lib/name-hebrew.mjs";
test("full-name aliases resolve consistently without surname matching", () => {
  for (const v of [
    "Djibril Diop",
    "Thialaw Diop Djibril",
    "תיאלאו דיוף דג׳יבריל",
    "דג׳יבריל דיוף",
    "ג'יבריל דיופ",
  ])
    assert.equal(transliterateName(v), "גיבריל דיופ");
  for (const v of ["Diop", "D. Diop", "Issa Diop", "דיופ"]) assert.equal(canonicalName(v), null);
});
import { uniquePlayers } from "../src/lib/player-identity.mjs";
import { lineupsSides } from "../src/lib/football-model.mjs";
test("four Diop entries resolve once per club and once across starters and bench", () => {
  const main = { id: "92c9940d-2fa0-4751-a3e3-aab2955ddbb0", club_id: "bs" };
  const other = { id: "ca955aae-a4c5-471d-bd3c-6ef35bb297ff", club_id: "bs" };
  assert.deepEqual(uniquePlayers([other, main, other, main]), [main]);
  const [home, away] = lineupsSides({
    home: {
      startingLineups: [
        { playerId: 3966822669 },
        { playerId: "4284612171" },
        { player_ref_id: main.id },
        { player_ref_id: other.id },
      ],
      bench: [{ playerId: "cmtyvhq7241dypf07hdorctf2" }],
    },
    away: { startingLineups: [{ playerId: 3966822669 }] },
  });
  assert.equal(home.players.length, 1);
  assert.equal(home.substitutes.length, 0);
  assert.equal(away.players.length, 1);
});
test("equal names and shirt numbers alone never merge players", () => {
  const p = { name: "Diop", shirt_number: "44" };
  assert.equal(uniquePlayers([p, p, { ...p, id: "1" }, { ...p, id: "2" }]).length, 4);
});
import { readFileSync } from "node:fs";
const season = JSON.parse(
  readFileSync(new URL("../src/lib/season-profiles.json", import.meta.url), "utf8"),
);
test("season profiles cover all clubs and use named player pages", () => {
  assert.equal(new Set(season.map((x) => x.club)).size, 14);
  assert.equal(new Set(season.map((x) => x.id)).size, season.length);
  for (const x of season) {
    assert.match(x.label, /[א-ת]/);
    assert.match(x.source, /^https:\/\/www\.sport5\.co\.il\/Player\/\d+\/\d+\//);
    if (x.image)
      assert.match(x.image, /^https:\/\/www\.sport5\.co\.il\/files\/\d+\/Black95x95\/\d+\.png$/i);
  }
});
test("Beer Sheva names resolve from old labels and full provider names", () => {
  for (const [name, old, expected, file] of [
    ["Igor Zlatanovic", "יגור זלאטאנוויק", "איגור זלטאנוביץ׳", "193429.png"],
    ["Javon East", "גאוון אסט", "ג׳בון איסט", "193433.png"],
  ]) {
    const record = season.find((x) => x.original === name);
    assert.equal(record.label, expected);
    assert.ok(record.image.endsWith(file));
    assert.equal(canonicalName(old), expected);
    assert.equal(canonicalName(name), expected);
  }
});

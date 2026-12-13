import assert from "node:assert/strict";
import test from "node:test";
import { report, minute80, statLabel } from "../src/lib/match-he.ts";
test("commentary distinguishes attempts from scored goals even with provider typo", () => {
  for (const word of ["goal", "gsoal"]) {
    assert.equal(report({ text: "Netanya shot on " + word }), "בעיטה למסגרת של מכבי נתניה.");
    assert.equal(
      report({ text: "H. Beer Sheva shot off " + word }),
      "בעיטה מחוץ למסגרת של הפועל באר שבע.",
    );
  }
  assert.equal(report({ text: "Hapoel Haifa goal" }), "שער להפועל חיפה!");
  assert.equal(report({ text: "2nd half start" }), "המחצית השנייה יצאה לדרך");
  assert.equal(statLabel("Passes Accurate"), "מסירות מדויקות");
});
test("vote opens at minute 80 and remains hidden before kick-off", () => {
  assert.equal(minute80({ status: "scheduled" }, [], [{ time: "85:00" }]), false);
  assert.equal(minute80({ status: "live" }, [], [{ time: "79:59" }]), false);
  assert.equal(minute80({ status: "live" }, [], [{ time: "80:00" }]), true);
  assert.equal(minute80({ status: "live" }, [{ minute: 81 }], []), true);
  assert.equal(minute80({ status: "finished" }, [], []), true);
});

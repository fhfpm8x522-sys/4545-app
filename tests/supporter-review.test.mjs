import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const rows = JSON.parse(
  readFileSync(new URL("../src/lib/supporter-review.json", import.meta.url), "utf8"),
);
test("review has unique stable IDs and no unresolved images", () => {
  assert.equal(rows.length, new Set(rows.map((r) => r.id)).size);
  for (const r of rows) {
    if (r.image) {
      assert.equal(new URL(r.image).protocol, "https:");
      assert.ok(r.credit);
      assert.doesNotMatch(r.image, /img97|ImageServer/i);
    }
    if (r.new) assert.ok(r.club && r.label && r.pos && !r.hide);
    if (r.sameAs) assert.ok(r.hide && r.id !== r.sameAs);
  }
});
test("reported transfers preserve IDs and omit former numbers when unknown", () => {
  for (const [name, n] of [
    ["אורי עזו", "23"],
    ["רועי לוי", "7"],
    ["יון ניקולאסקו", null],
    ["אור ישראלוב", "20"],
  ]) {
    const r = rows.find((x) => x.label === name);
    assert.ok(r.before && r.before !== r.club && !r.new);
    assert.equal(r.shirt, n);
  }
});
test("December follow-up preserves Shay ID and corrects adult squad and shirt numbers", () => {
  const shay = rows.find((x) => x.id === "9493dd61-fb92-4fd1-bd3e-60c11a7d5387");
  assert.equal(shay.label, "שי בן דוד");
  assert.equal(shay.shirt, "32");
  assert.equal(rows.find((x) => x.label === "זוהר גרינברג").shirt, "33");
  assert.equal(rows.filter((x) => x.label === "רועי מגור" && !x.hide).length, 1);
  for (const status of ["נוער", "ללא קבוצה", "פרש", "בני אום אל פאחם", "הפועל בית שאן"])
    assert.ok(rows.some((x) => x.status === status && x.hide));
});
test("association portraits have distinct IDs", () => {
  const pics = Object.values(
    JSON.parse(
      readFileSync(new URL("../src/lib/association-photos.json", import.meta.url), "utf8"),
    ),
  );
  assert.equal(new Set(pics.map((x) => x.photo)).size, 8);
  assert.equal(pics.find((x) => x.label === "יהונתן מלכה").photo, 627745);
  assert.equal(pics.find((x) => x.label === "ניב גוטליב").photo, 560042);
});

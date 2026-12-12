import fs from "node:fs";
import assert from "node:assert/strict";
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const clubs = read("scripts/league-teams.json"),
  profiles = read("src/lib/season-profiles.json"),
  changes = read("src/lib/supporter-review.json"),
  previous = read("src/lib/reviewed-roster.json");
const source = "https://www.sport5.co.il/liga.aspx?folderid=44";
const html = await (await fetch(source, { signal: AbortSignal.timeout(15000) })).text();
const date = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });
assert.ok(html.includes("2026/2027") && date < "2027-07-01");
const rows = [],
  games = {},
  standings = {};
for (const tr of html.split("<tr")) {
  const body = tr.split("</tr>")[0],
    club = clubs[body.match(/team\.aspx\?FolderID=(\d+)/)?.[1]];
  const cells = [...body.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((x) => x[1]);
  if (club && cells.length === 9 && cells[1].includes("ancTeam")) {
    const [played, w, d, l] = cells.slice(2, 6).map(Number);
    assert.equal(played, w + d + l);
    const [ga, gf] = cells[6].split("-").map(Number);
    assert.equal(gf - ga, Number(cells[7]));
    standings[club] = {
      position: Number(cells[0]),
      points: Number(cells[8]),
      wins: w,
      draws: d,
      losses: l,
      played,
      goals_for: gf,
      goals_against: ga,
      goal_difference: gf - ga,
    };
    games[club] = played;
  }
}
assert.equal(Object.keys(games).length, 14);
const league = Object.values(standings);
assert.equal(league.length, 14);
assert.equal(new Set(league.map((r) => r.position)).size, 14);
assert.equal(
  league.reduce((total, r) => total + r.goal_difference, 0),
  0,
);
assert.equal(
  league.reduce((total, r) => total + r.wins - r.losses, 0),
  0,
);
for (const row of league)
  assert.ok(
    [row.goals_for, row.goals_against, row.played, row.wins, row.draws, row.losses].every(
      (x) => Number.isInteger(x) && x >= 0,
    ),
  );
const aliases = {
  "אדריאן אוגריסה": "53293754-f414-45f2-8c8f-c67aea3d374c",
  "אילון אלמוג": "8032b90e-9f8c-4c25-b134-5b1d8073a68f",
};
const norm = (s) => s.replace(/[^א-ת]/g, "");
const path = (s) => s?.match(/\/Player\/\d+\/\d+\//)?.[0];
for (const [metric, title] of [
  ["goals", "מלך השערים"],
  ["assists", "מלך הבישולים"],
]) {
  const section = html.slice(html.lastIndexOf(title)).split("</table>")[0];
  for (const row of section.split("<tr>").slice(2)) {
    const code = row.match(/team\.aspx\?FolderID=(\d+)/)?.[1];
    if (!code) continue;
    const club = clubs[code],
      ref = path(row),
      name = row
        .match(/class="medium"><a[^>]*>([^<]+)/)?.[1]
        ?.replace(/&#39;|'|\x60/g, "׳")
        .trim();
    const value = Number(row.match(/<td>(\d+)<\/td>\s*<\/tr>/)?.[1]);
    if (!(club && name && ref && value > 0 && value < 100)) {
      console.log(code, name, ref, value);
      continue;
    }
    const player = profiles.find((x) => x.club === club && path(x.source) === ref);
    const other = changes.filter(
      (x) =>
        x.club === club &&
        !x.hide &&
        (path(x.source) === ref || norm(x.label || "") === norm(name)),
    );
    const official = previous.filter((x) => x.club_id === club && norm(x.name_he) === norm(name));
    const id =
      player?.id ??
      aliases[name] ??
      (other.length === 1 ? other[0].id : official.length === 1 ? official[0].id : null);
    rows.push({ club, metric, name, value, id });
  }
}
for (const club of Object.values(clubs))
  for (const metric of ["goals", "assists"])
    assert.ok(rows.some((r) => r.club === club && r.metric === metric));
console.log(
  date,
  rows.length,
  rows.filter((x) => !x.id).map((x) => x.name),
);
assert.equal(new Set(rows.map((r) => r.id + "-" + r.metric)).size, rows.length);
assert.ok(
  rows.every((r) => r.id),
  "Unmapped player in league rankings; review before publishing",
);
fs.writeFileSync(
  "src/lib/league-rankings.json",
  JSON.stringify({ date, source, rows, games, standings }, null, 2),
);

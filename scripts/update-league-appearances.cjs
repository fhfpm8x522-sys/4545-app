const fs = require("node:fs");
const rankings = require("../src/lib/league-rankings.json");
const changes = require("../src/lib/supporter-review.json");
const profiles = require("../src/lib/season-profiles.json");
const output = {};
const norm = (s) => s.replace(/[^א-ת]/g, "");
const players = [...profiles, ...changes.filter((x) => x.new)];
async function refresh() {
  for (const { id, source, club, label } of players) {
    if (
      !source.startsWith("https://www.sport5.co.il/Player/") ||
      changes.some((x) => x.id === id && (x.hide || x.club !== club))
    )
      continue;
    const r = await fetch(source, { signal: AbortSignal.timeout(10000) });
    if ([403, 429].includes(r.status))
      throw Error("Source unavailable, leaving snapshot unchanged");
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (!r.ok) continue;
    const s = (await r.text()).replaceAll("&#39;", "'");
    const title = s.match(/<h1 itemprop="itemreviewed">([^<]+)/)?.[1];
    if (
      !title ||
      (norm(title) !== norm(decodeURIComponent(source.split("/").pop()).replaceAll("-", " ")) &&
        norm(title) !== norm(label))
    )
      continue;
    const i = s.indexOf('class="info-data');
    const m = s
      .slice(i, i + 5000)
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .match(/2026\/27 פתח הוחלף החליף שערים בישולים צהוב אדום (\d+) (\d+) (\d+) (\d+) (\d+) /);
    if (!m) continue;
    const [starts, sub, bench, goals, assists] = m.slice(1).map(Number),
      count = starts + bench;
    if (!count || count > rankings.games[club] || sub > starts) continue;
    const metric = (key) =>
      rankings.rows.find((x) => x.id === id && x.club === club && x.metric === key)?.value ?? 0;
    if (metric("goals") === goals && metric("assists") === assists) output[id] = { club, count };
  }
  if (new Set(Object.values(output).map((x) => x.club)).size !== 14)
    throw Error("Incomplete league coverage");
  fs.writeFileSync("src/lib/league-appearances.json", JSON.stringify(output, null, 2));
}
refresh();

import fs from "node:fs";
import { createServer } from "vite";
import { createHash } from "node:crypto";
if (fs.existsSync(".env")) process.loadEnvFile();
const get = async (path) => {
  const r = await fetch(process.env.VITE_SUPABASE_URL + "/rest/v1/" + path, {
    headers: { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY },
  });
  if (!r.ok) throw Error(r.status + " " + (await r.text()).slice(0, 180));
  return r.json();
};
const clubs = await get("clubs?select=id,name_he"),
  raw = [];
for (let offset = 0; ; offset += 500) {
  const page = await get("players?select=*&active=eq.true&order=id&limit=500&offset=" + offset);
  raw.push(...page);
  if (page.length < 500) break;
}
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const { prepareRoster } = await server.ssrLoadModule("/src/lib/roster.ts");
const { clubSnapshot, leagueStats } = await server.ssrLoadModule("/src/lib/league-stats.ts");
const photos = JSON.parse(fs.readFileSync("src/lib/association-photos.json", "utf8"));
const rows = clubs.flatMap((c) =>
  prepareRoster(raw, [c.id]).map((p) => ({
    club: c.name_he,
    id: p.id,
    team: c.id,
    name: p.name_he,
    en: p.name,
    num: p.number ?? p.shirt_number,
    pos: p.goal_position || p.position,
    img: photos[p.id]
      ? "https://www.football.org.il/ImageServer/GetImage.ashx?type=2&id=" +
        photos[p.id].photo +
        "&width=240&height=305"
      : p.image_url,
    provider: p.goal_api_id,
    stats: leagueStats(p.id, c.id),
  })),
);
const dupes = (list, key) =>
  Object.values(
    Object.groupBy(
      list.filter((p) => p[key]),
      (p) => p[key],
    ),
  )
    .filter((g) => g.length > 1)
    .map((g) => g.map((p) => p.name + " " + p.club));
const summary = clubs.map((c) => {
  const a = rows.filter((p) => p.team === c.id),
    s = clubSnapshot(c.id);
  return [
    c.name_he,
    a.length,
    ...["name", "num", "pos", "img"].map((k) => a.filter((p) => !p[k]).length),
    a.filter((p) => p.stats.appearances == null).length,
    dupes(a, "num").length,
    s?.points,
    s?.goal_difference,
  ];
});
await server.close();
console.log(summary.map((a) => a.join(" | ")).join("\n"));
console.log(
  "active",
  raw.length,
  "shown",
  rows.length,
  "noClub",
  raw.filter((p) => !p.club_id).length,
);
for (const k of ["name", "provider", "img"])
  console.log(k, JSON.stringify(dupes(rows, k)).slice(0, 400));
if (process.argv[2] && !process.argv[2].startsWith("--"))
  fs.writeFileSync(process.argv[2], JSON.stringify(rows));
if (process.argv[3] === "--photos") {
  const urls = [...new Set(rows.map((p) => p.img).filter(Boolean))],
    out = {};
  async function worker() {
    while (urls.length) {
      const u = urls.pop();
      try {
        let url = new URL(u);
        if (
          url.protocol !== "https:" ||
          ![
            "www.football.org.il",
            "www.sport5.co.il",
            new URL(process.env.VITE_SUPABASE_URL).hostname,
            "images.fotmob.com",
            "static.maccabi-tlv.co.il",
            "www.mhaifafc.com",
            "mhfc-content-bucket-prod.s3.eu-central-1.amazonaws.com",
            "fcmn.co.il",
            "www.beitarfc.co.il",
            "images.wcdn.co.il",
            "hptinfo.com",
            "photo.one.co.il",
          ].includes(url.host)
        )
          continue;
        const r = await fetch(u, { redirect: "error", signal: AbortSignal.timeout(8500) });
        out[u] =
          r.ok && r.headers.get("content-type")?.startsWith("image/")
            ? createHash("sha256")
                .update(Buffer.from(await r.arrayBuffer()))
                .digest("hex")
            : "HTTP " + r.status;
      } catch {
        out[u] = "unavailable";
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  fs.writeFileSync(process.argv[2] + ".photos", JSON.stringify(out));
}

// Reviewed local IDs and the corresponding provider IDs. Never group by name alone.
const identities = [
  // Assaf Tzur, Hapoel Tel Aviv GK 22 — IFA match 1120644 / Sport5 17881
  [
    "ff6cefd8-a61f-48dd-928a-a92ceb75fc85",
    "c623df73-f65d-4c1b-bca4-f4deb9613f36",
    "cmri0h9twc0fplb07s3xa0ffb",
    "cmtyvhu774shgpf07l962208v",
    "3460693488",
    "761889201",
  ],
  // Tamir Glazer, Hapoel Ramat Gan MF 24 — IFA match 1121224 / Sport5 38167
  [
    "86d7d064-3138-4905-88f6-f16eb67f0793",
    "5ecee9d2-8209-4e0e-9d97-d4db3e37ce0e",
    "cmr7m5f5v5hddrx06k3fma41j",
    "cmri8zouzeivhlb077998f82b",
    "2441102800",
    "520098203",
  ],
  [
    "92c9940d-2fa0-4751-a3e3-aab2955ddbb0",
    "ca955aae-a4c5-471d-bd3c-6ef35bb297ff",
    "cmri8zjk2ehawlb07fkh534cg",
    "cmtyvhq7241dypf07hdorctf2",
    "4284612171",
    "3966822669",
  ],
  [
    "d6c38466-1b7f-4fc8-a998-7c19d60faf59",
    "44a00bae-27a4-4421-9405-1feec91bdb68",
    "cmri8zjxnehhulb07frz7c76z",
    "cms1b5pnpamqukw06z3fq7kan",
    "63106393",
    "2277424545",
  ],
  [
    "fc11d4ee-17c8-45f9-b06f-067712442c19",
    "cd931db3-897f-4352-97d6-0e4ced3c2937",
    "cmri0h8wcbzy5lb07wtvhj9qi",
    "cmtfaqn7g5lvko807gtv6wqb2",
    "899711880",
    "2495936485",
  ],
];
const known = new Map(identities.flatMap((group) => group.map((id) => [id, group[0]])));
export function playerKey(p) {
  const local = p.player_ref_id ?? p.id;
  const provider = p.goal_player_id ?? p.playerId ?? p.goal_api_id;
  return (
    known.get(String(p.player_ref_id)) ??
    known.get(String(provider)) ??
    known.get(String(local)) ??
    (provider ? "provider:" + provider : local ? "local:" + local : null)
  );
}
export function uniquePlayers(rows) {
  const result = new Map();
  for (const p of rows) {
    const id = playerKey(p);
    const key = id ? (p.club_id ?? "") + "|" + id : Symbol();
    const rank = (x) =>
      8 * Number((x.player_ref_id ?? x.id) === id) +
      4 * Number(!!x.name_he_verified) +
      2 * Number(!!(x.goal_position || x.position)) +
      Number(!!(x.image_url || x.playerImage));
    if (!result.has(key) || rank(p) > rank(result.get(key))) result.set(key, p);
  }
  return [...result.values()];
}

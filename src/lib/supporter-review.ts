import changes from "./supporter-review.json";
import type { Player } from "./app-types";
const local = new Map(changes.map((x) => [x.id, x]));
const provider = new Map(changes.filter((x) => x.provider).map((x) => [x.provider, x]));
type Snapshot = Player & { goal_updated_at?: string | null };
function current(p: Snapshot) {
  const x = local.get(p.id);
  if (
    !x ||
    (p.club_id !== x.before && p.club_id !== x.club) ||
    (p.goal_updated_at && Date.parse(p.goal_updated_at) >= Date.parse("2026-12-13T00:00:00+02:00"))
  )
    return;
  return x;
}
export function excluded(p: Snapshot) {
  return current(p)?.hide === true;
}
export function incoming(clubs: string[]) {
  return changes
    .filter((x) => x.before && x.before !== x.club && !x.hide && clubs.includes(x.club))
    .map((x) => x.id);
}
export function applyCorrections(p: Snapshot): Player {
  const x = current(p);
  if (!x || x.hide) return p;
  return {
    ...p,
    club_id: x.club,
    ...(x.label ? { name_he: x.label, name_he_verified: true, name_he_source: x.source } : {}),
    ...(x.pos ? { goal_position: x.pos } : {}),
    ...("shirt" in x
      ? { shirt_number: x.shirt ?? null, number: x.shirt ? Number(x.shirt) : null }
      : {}),
    ...(x.image
      ? {
          image_url: x.image,
          image_source_url: x.image,
          image_credit: x.credit ?? null,
          image_license_url: null,
        }
      : {}),
  };
}
export function correctLineup(p: any) {
  const x = local.get(p.player_ref_id) ?? provider.get(String(p.playerId));
  if (!x) return p;
  return {
    ...p,
    ...(x.label ? { name_he: x.label } : {}),
    ...(x.image
      ? {
          playerImage: x.image,
          image_source_url: x.image,
          image_credit: x.credit,
          image_license_url: null,
        }
      : {}),
  };
}

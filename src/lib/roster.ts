import { applyCorrections, excluded, incoming } from "./supporter-review";
import { uniquePlayers } from "./player-identity.mjs";
import reviewed from "./reviewed-roster.json";
import type { Player } from "./app-types";
import { isRosterPlayer } from "./player-model.mjs";

const byId = new Map(reviewed.map((r) => [r.id, r]));
export function rosterFilter(clubs: string[]) {
  const ids = reviewed.filter((r) => clubs.includes(r.club_id) && !r.added).map((r) => r.id);
  ids.push(...incoming(clubs));
  return (
    "club_id.in.(" + clubs.join(",") + ")" + (ids.length ? ",id.in.(" + ids.join(",") + ")" : "")
  );
}
import { applySeasonProfile } from "./season-profiles";
export function reviewedPlayer(player: Player & { goal_updated_at?: string | null }): Player {
  return applyCorrections(applySeasonProfile(applyClubReview(player)));
}
function applyClubReview(p: Player & { goal_updated_at?: string | null }): Player {
  const r = byId.get(p.id);
  if (
    !r ||
    (p.club_id && p.club_id !== r.club_id) ||
    (p.goal_updated_at && p.goal_updated_at >= "2026-12-13")
  )
    return p;
  return {
    ...p,
    club_id: r.club_id,
    name_he: r.name_he,
    name_he_verified: true,
    name_he_source:
      r.source ??
      (r.image_url
        ? "https://www.maccabi-tlv.co.il/הקבוצות/קבוצה-בוגרת/סגל/"
        : "https://www.365scores.com/he/football/team/hapoel-beer-sheva-579/squad"),
    shirt_number: r.shirt_number,
    goal_position: r.goal_position,
    ...(r.image_url
      ? {
          image_url: r.image_url,
          image_credit: "מכבי תל אביב",
          image_source_url: "https://www.maccabi-tlv.co.il/הקבוצות/קבוצה-בוגרת/סגל/",
          image_license_url: null,
        }
      : {}),
  };
}
export function prepareRoster(input: Player[], clubs: string[]) {
  return uniquePlayers(
    input
      .filter((p) => !excluded(p))
      .map(reviewedPlayer)
      .filter((p) => p.club_id && clubs.includes(p.club_id) && isRosterPlayer(p)),
  );
}

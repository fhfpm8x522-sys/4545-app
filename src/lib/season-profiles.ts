import season from "./season-profiles.json";
import type { Player } from "./app-types";
const local = new Map(season.map((r) => [r.id, r]));
const provider = new Map(season.map((r) => [r.provider, r]));
export function applySeasonProfile(player: Player & { goal_updated_at?: string | null }): Player {
  const r = local.get(player.id);
  if (
    !r ||
    player.club_id !== r.club ||
    (player.goal_updated_at && player.goal_updated_at >= "2026-12-13")
  )
    return player;
  return {
    ...player,
    name_he: r.label,
    goal_position: player.goal_position || r.pos,
    name_he_verified: true,
    name_he_source:
      player.name_he_verified && player.name_he === r.label && player.name_he_source
        ? player.name_he_source
        : r.source,
    ...(r.image
      ? {
          image_url: r.image,
          image_source_url: r.source,
          image_credit: "ערוץ הספורט",
          image_license_url: null,
        }
      : {}),
  };
}
export function applyLineupProfile(player: any) {
  const r = local.get(player.player_ref_id) ?? provider.get(String(player.playerId));
  if (!r) return player;
  return {
    ...player,
    name_he: r.label,
    ...(r.image
      ? {
          playerImage: r.image,
          image_credit: "ערוץ הספורט",
          image_source_url: r.source,
          image_license_url: null,
        }
      : {}),
  };
}

export type StadiumMapItem = {
  name_he?: string | null;
  seating_map_url?: string | null;
  seating_map_image_url?: string | null;
  source_checked_at?: string | null;
};
export function safeStadiumMapUrl(value: unknown): string | null;
export function stadiumMapPresentation(stadium: StadiumMapItem | null | undefined): {sourceUrl: string; imageUrl: string | null; checkedAt: string | null} | null;
export function clampStadiumMapZoom(value: unknown): number;

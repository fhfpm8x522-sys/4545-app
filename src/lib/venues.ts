import venues from "./venues.json";
export const clean = (s: string) =>
  s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^א-תa-z0-9]/g, "")
    .replaceAll("תלאביב", "תא")
    .replaceAll("בארשבע", "בש")
    .replaceAll("פתחתקוה", "פת")
    .replaceAll("פתחתקווה", "פת")
    .replaceAll("קרית", "קריית");
export function venue(s: any) {
  const v = venues.find((v) => clean(v.provider_name) === clean(s.provider_name || ""));
  if (!v) return { ...s, clubs: [] };
  return {
    ...v,
    ...s,
    name_he:
      v.country === "ישראל" && !v.name_he.includes("אצטדיון") ? "אצטדיון " + v.name_he : v.name_he,
    city: v.city,
    country: v.country,
    clubs: v.clubs,
    ...(!s.exterior_image_url && v.exterior_image_url
      ? {
          exterior_image_url: v.exterior_image_url,
          image_credit: v.image_credit,
          image_source_url: v.image_source_url,
          image_license_url: v.image_license_url,
        }
      : {}),
  };
}
export function directory(rows: any[], local: boolean, term: string, club: string) {
  const home = (s: any) => !!club && s.clubs.some((x: string) => clean(x) === clean(club));
  return rows
    .map(venue)
    .filter(
      (s) =>
        ["ישראל", "Israel", "IL"].includes(s.country) === local &&
        [s.name_he, s.provider_name, s.city, s.country, ...s.clubs].some((t) =>
          clean(t || "").includes(clean(term)),
        ),
    )
    .sort(
      (a, b) =>
        Number(home(b)) - Number(home(a)) ||
        Number(b.name_he === "קאמפ נואו") - Number(a.name_he === "קאמפ נואו") ||
        a.name_he.localeCompare(b.name_he, "he"),
    );
}

export function stadiumName(name: string) {
  const known = venues.find((s) => clean(s.provider_name) === clean(name));
  return known?.name_he ?? name;
}

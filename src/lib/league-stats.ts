import ranking from "./league-rankings.json";
import appearances from "./league-appearances.json";
export const leagueDate = ranking.date.split("-").reverse().join(".");
export const leagueSource = ranking.source;
export function leagueLeaders(club: string, metric: "goals" | "assists") {
  const rows = ranking.rows.filter((x) => x.club === club && x.metric === metric);
  const best = Math.max(...rows.map((x) => x.value));
  return rows.filter((x) => x.value === best);
}
export function leagueStats(id: string, club: string | null) {
  const rows = ranking.rows.filter((r) => r.club === club && r.id === id);
  const apps = (appearances as Record<string, { club: string; count: number }>)[id];
  return {
    goals: rows.find((r) => r.metric === "goals")?.value ?? null,
    assists: rows.find((r) => r.metric === "assists")?.value ?? null,
    appearances: apps && apps.club === club ? apps.count : null,
    minutes: null,
  };
}

export function clubSnapshot(id: string) {
  return ranking.standings[id as keyof typeof ranking.standings];
}

import type { Club, Match } from "./app-types";
export function timeline(data: {
  club: Club;
  standing: { position: number | null; points: number | null } | null | undefined;
  matches: Match[];
  chants: { id: string; enabled: boolean | null; line: string | null }[];
  slots: { chant_id: string | null; slot_time: string; enabled: boolean | null; override_date: string | null }[];
}, now?: number): Array<{date:number; club:string; form:string[]}>;
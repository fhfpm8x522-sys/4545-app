import { pickWidgetSlot } from "./runtime-utils.mjs";
import { recentForm } from "./form.mjs";

export function timeline({ club, standing, matches, chants, slots }, now = Date.now()) {
  const future = matches
    .filter(
      (m) => m.status === "scheduled" && Date.parse(m.kickoff) > now && m.home_name && m.away_name,
    )
    .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
  const form = recentForm(
    matches
      .filter((m) => Date.parse(m.kickoff) <= now)
      .sort((a, b) => Date.parse(b.kickoff) - Date.parse(a.kickoff)),
    club.id,
  );
  const times = new Set([now]);
  const limit = now + 86400000;
  const cursor = new Date(now);
  cursor.setHours(Math.floor(cursor.getHours() / 3) * 3 + 3, 0, 0, 0);
  while (+cursor < limit) {
    times.add(+cursor);
    cursor.setHours(cursor.getHours() + 3);
  }
  for (const m of future.slice(0, 16))
    if (Date.parse(m.kickoff) < limit) times.add(Date.parse(m.kickoff));
  const enabled = chants.filter((c) => c.enabled && c.line);
  return [...times]
    .sort((a, b) => a - b)
    .map((date) => {
      const d = new Date(date);
      const day = [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0"),
      ].join("-");
      const hour = Math.floor(d.getHours() / 3) * 3;
      const slot = pickWidgetSlot(
        slots.filter((s) => s.enabled && parseInt(s.slot_time, 10) === hour),
        day,
      );
      const song =
        enabled.find((c) => c.id === slot?.chant_id) ??
        enabled[Math.floor(date / 10800000) % enabled.length];
      const next = future.find((m) => Date.parse(m.kickoff) > date);
      return {
        date,
        club: club.short_name_he || club.name_he,
        rank: standing?.position,
        points: standing?.points,
        form,
        fixture: next ? next.home_name + " מול " + next.away_name : null,
        kickoff: next ? Date.parse(next.kickoff) : null,
        line: song?.line,
      };
    });
}

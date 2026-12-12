// Results arrive newest first. Each badge is from the selected club's perspective.
export function recentForm(matches, clubId) {
  const results = [];
  for (const m of matches) {
    if (m.status !== "finished" || ![m.home_score,m.away_score].every(n=>Number.isInteger(n)&&n>=0)) continue;
    const home = m.home_club_id === clubId;
    if (home === (m.away_club_id === clubId)) continue;
    const diff = (m.home_score - m.away_score) * (home ? 1 : -1);
    results.push(diff === 0 ? "ת" : diff > 0 ? "נ" : "ה");
    if (results.length === 5) break;
  }
  return results;
}

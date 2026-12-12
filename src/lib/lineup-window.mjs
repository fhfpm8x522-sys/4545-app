export function lineupOpen(kickoff, now) {
  return Number.isFinite(kickoff) && now < kickoff - 2 * 60 * 60 * 1000;
}

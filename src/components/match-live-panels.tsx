import { Buzz } from "./match-moderation";
import { statLabel, report } from "@/lib/match-he";
import { PlayerPhoto } from "./player-photo";
import { correctLineup } from "@/lib/supporter-review";
import { applyLineupProfile } from "@/lib/season-profiles";
import { canonicalName } from "@/lib/name-hebrew.mjs";
const playerLabel = (p: any) =>
  canonicalName(p.lineupPlayer ?? p.playerName ?? p.name) ??
  canonicalName(p.name_he) ??
  p.name_he ??
  p.lineupPlayer ??
  p.playerName ??
  p.name ??
  "שחקן";
import { Link } from "@tanstack/react-router";
import { averageRatings, statsPeriods } from "@/lib/match-insights.mjs";
import { useState } from "react";
import {
  lineupsSides,
  formationBands,
  providerRows,
  matchStats,
  safeSourceUrl,
  finiteNumber,
} from "@/lib/football-model.mjs";
export function MatchLivePanels({
  match,
  events,
  fallback,
  data,
  homeName,
  awayName,
}: {
  match: any;
  events: any[];
  fallback: Record<string, [number, number]>;
  data: any;
  homeName: string;
  awayName: string;
}) {
  const [tab, setTab] = useState(match.status === "finished" ? "stats" : "lineups");
  const [side, pick] = useState(0);
  const [period, setPeriod] = useState("full");
  const sides = lineupsSides(data?.lineups).map((side) => ({
    ...side,
    players: side.players.map(applyLineupProfile).map(correctLineup),
  }));
  const periods = statsPeriods(data?.statistics);
  const source = periods.find((p) => p.key === period)?.rows ?? [];
  const stats = (
    source.length || period !== "full"
      ? source
      : Object.entries(fallback).map(([label, [home, away]]) => ({ label, home, away }))
  ).filter((s) => statLabel(s.label));
  const reports = providerRows(data?.commentary).filter(report);
  const entered = (s: any) =>
    s.substitutes
      .filter(
        (p: any) =>
          Number(p.minutesPlayed ?? p.minutes) > 0 ||
          p.subbedIn === true ||
          p.substitutionInMinute != null ||
          events.some(
            (e) =>
              e.team_side === s.side &&
              String(e.event_type).includes("sub") &&
              [
                e.secondary_player?.goal_api_id,
                e.secondary_player_name,
                e.secondary_player_ref_id,
              ].some(
                (id) =>
                  id &&
                  [p.playerId, p.playerKey, p.lineupPlayer, p.playerName, p.name, p.player_ref_id]
                    .map(String)
                    .includes(String(id)),
              ),
          ),
      )
      .map(applyLineupProfile)
      .map(correctLineup);
  const rated = averageRatings(data?.lineups);
  return (
    <section className="space-y-3">
      {data?.stale && (
        <p className="panel p-3 text-xs text-amber-400">
          מוצגים נתונים שמורים. מקור הנתונים מושהה או אינו זמין; אין כאן אישור לעדכון חי.
        </p>
      )}
      <div className="flex gap-2 overflow-x-auto">
        {[
          ["lineups", "הרכבים וציונים"],
          ["stats", "נתוני משחק"],
          ["commentary", "דקה אחר דקה"],
          ["buzz", "באזז"],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key!)}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm ${tab === key ? "border-club bg-club/15 text-club" : "border-border"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "lineups" && (
        <div className="space-y-2">
          <div dir="rtl" className="grid grid-cols-2 rounded-xl bg-muted p-1">
            {[homeName, awayName].map((team, i) => (
              <button
                key={i}
                aria-pressed={side === i}
                onClick={() => pick(i)}
                className="rounded-lg p-3 text-sm font-bold aria-pressed:bg-club aria-pressed:text-white"
              >
                {team}
              </button>
            ))}
          </div>
          {sides.map((s, i) =>
            side !== i ? null : (
              <div key={s.side} className="panel overflow-hidden">
                <h3 className="p-3 text-center font-bold">
                  {i === 0 ? homeName : awayName}{" "}
                  {s.formation && (
                    <bdi dir="ltr">{String(s.formation).match(/[1-9]/g)?.join("-")}</bdi>
                  )}
                </h3>
                {!s.players.length ? (
                  <p className="p-4 text-center text-sm text-muted-foreground">
                    ההרכב עדיין לא פורסם על ידי הספק.
                  </p>
                ) : (
                  <div className="football-pitch space-y-5 p-3">
                    {formationBands(s.formation, s.players).map((band, bi) => (
                      <div
                        key={bi}
                        className={`flex flex-wrap justify-evenly gap-y-2 ${band.length > 5 ? "gap-y-5" : ""}`}
                      >
                        {band.map((p, pi) => {
                          const rating = finiteNumber(p.rating, p.playerRating, p.lineupRating);
                          return (
                            <div
                              key={p.playerId ?? pi}
                              style={{
                                width: 100 / Math.min(5, Math.max(4, band.length)) - 3 + "%",
                              }}
                              className="text-center text-[10px]"
                            >
                              <div className="relative mx-auto grid size-10 place-items-center rounded-full bg-black/50">
                                <PlayerPhoto
                                  id={p.player_ref_id ?? p.playerId}
                                  src={safeSourceUrl(p.playerImage) ? p.playerImage : null}
                                  className="size-10 rounded-full object-cover"
                                />
                                <span className="absolute -bottom-1 -right-1 rounded-full bg-background px-1 font-bold">
                                  {p.lineupNumber ?? p.number ?? "—"}
                                </span>
                              </div>
                              <p className="mt-2 leading-tight">
                                {p.player_ref_id ? (
                                  <Link
                                    to="/player/$playerId"
                                    params={{ playerId: p.player_ref_id }}
                                  >
                                    {playerLabel(p)}
                                  </Link>
                                ) : (
                                  playerLabel(p)
                                )}
                              </p>
                              <span className="mt-1 inline-block rounded bg-background/80 px-1.5">
                                {rating !== null ? rating.toFixed(1) : "אין ציון"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
                {!!entered(s).length && (
                  <section className="p-3">
                    <h4 className="font-bold">נכנסו מהספסל</h4>
                    {entered(s).map((p: any, i: number) => (
                      <div
                        className="flex justify-between border-b py-2 text-sm"
                        key={p.playerId ?? i}
                      >
                        <span>{playerLabel(p)}</span>
                        <span>
                          {finiteNumber(p.rating, p.playerRating, p.lineupRating)?.toFixed(1) ??
                            "—"}
                        </span>
                      </div>
                    ))}
                  </section>
                )}
                <p className="px-3 pt-3 text-xs">
                  ממוצע ציוני הרכב: {rated[i]?.average?.toFixed(2) ?? "—"}{" "}
                  {rated[i]?.rated ? `(${rated[i].rated} שחקנים עם ציון)` : ""}
                </p>
                <p className="px-3 py-2 text-[10px] text-muted-foreground">
                  ציוני שחקנים מוצגים רק כאשר הספק מפרסם אותם. שמות ללא אימות מקור מוצגים בתעתיק
                  אוטומטי.
                </p>
                {s.players.some((p) => p.image_credit) && (
                  <details className="px-3 pb-3 text-[10px] text-muted-foreground">
                    <summary>מקורות ורישיונות צילום</summary>
                    {s.players
                      .filter((p) => p.image_credit)
                      .map((p) => (
                        <p key={p.playerId}>
                          {playerLabel(p)}: {p.image_credit}{" "}
                          {p.image_source_url && (
                            <a
                              href={p.image_source_url}
                              target="_blank"
                              rel="noreferrer"
                              className="underline"
                            >
                              מקור
                            </a>
                          )}{" "}
                          {p.image_license_url && (
                            <a
                              href={p.image_license_url}
                              target="_blank"
                              rel="noreferrer"
                              className="underline"
                            >
                              רישיון
                            </a>
                          )}
                        </p>
                      ))}
                  </details>
                )}
              </div>
            ),
          )}
        </div>
      )}
      {tab === "stats" && (
        <div className="panel divide-y divide-border p-4">
          <div className="flex flex-wrap gap-2 pb-3">
            {periods.map((p) => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key)}
                className={`rounded-full border px-3 py-1 text-xs ${period === p.key ? "border-club text-club" : "border-border"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex justify-between py-3 font-bold">
            <span>{homeName}</span>
            <span>{awayName}</span>
          </div>
          {!stats.length ? (
            <p className="text-sm text-muted-foreground">אין נתונים לתקופה שנבחרה בכיסוי הספק.</p>
          ) : (
            stats.map((s) => (
              <div key={statLabel(s.label)} className="py-3">
                <div dir="ltr" className="flex justify-between">
                  <b>{s.home}</b>
                  <span dir="rtl" className="text-xs text-muted-foreground">
                    {statLabel(s.label)}
                  </span>
                  <b>{s.away}</b>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded bg-muted" dir="ltr">
                  <div
                    className="h-full bg-club"
                    style={{
                      width: `${(Number(s.home) / (Number(s.home) + Number(s.away) || 1)) * 100}%`,
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      )}
      {tab === "commentary" && (
        <div className="panel divide-y divide-border p-4">
          {!reports.length ? (
            <p className="text-sm text-muted-foreground">
              אין עדיין דיווח מפורט בעברית. אירועי המשחק מופיעים בציר הזמן.
            </p>
          ) : (
            reports.map((r, i) => (
              <p key={r.id ?? i} className="py-2 text-sm">
                <bdi className="ml-2 font-bold text-club" dir="ltr">
                  {r.minute ?? r.time ?? ""}
                </bdi>
                {report(r)}
              </p>
            ))
          )}
        </div>
      )}
      {tab === "buzz" && <Buzz match={match} />}
      {data?.updatedAt && (
        <p className="text-[10px] text-muted-foreground">
          קריאת מקור: {new Date(data.updatedAt).toLocaleTimeString("he-IL")} · רענון לפי מצב המשחק
          וכיסוי הספק
        </p>
      )}
    </section>
  );
}

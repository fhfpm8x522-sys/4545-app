import { minute80 } from "@/lib/match-he";
import { providerRows } from "@/lib/football-model.mjs";
import { RemoveMessage } from "@/components/match-moderation";
import { blockedChat, chatWarning } from "@/lib/chat-policy.mjs";
import { MatchStadiumLink } from "@/components/match-stadium-link";
import { userError } from "@/lib/user-errors.mjs";
import { finiteNumber } from "@/lib/football-model.mjs";
import { MatchMotm } from "@/components/match-motm";
import {
  publicMatchSnapshot,
  savePublicSnapshot,
  getPublicStorage,
} from "@/lib/public-offline.mjs";
import { MatchTimeline } from "@/components/match-timeline";
import { MatchHistory } from "@/components/match-history";
import { MatchWinnerPoll } from "@/components/match-winner-poll";
import { FanGuesses } from "@/components/fan-guesses";
import { PersonalMatchTools } from "@/components/personal-match-tools";
import { MatchLivePanels } from "@/components/match-live-panels";
import { useFootballData } from "@/lib/football-query";
import { assertResults } from "@/lib/runtime-utils.mjs";
import { QueryFeedback } from "@/components/query-feedback";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app-shell";
import { NextMatchCard, matchState, type Match } from "@/components/next-match-card";
import { useSession, useProfile } from "@/lib/session";
import { publicProfiles } from "@/lib/data";
import { displayPlayerName } from "@/lib/app-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/match/$matchId")({
  head: () => ({ meta: [{ title: "מרכז המשחק — 45:45" }] }),
  component: MatchCenter,
});

function MatchCenter() {
  const { matchId } = Route.useParams();
  const { user } = useSession();
  const qc = useQueryClient();
  const { data: profile } = useProfile(user?.id);
  const [attendanceBusy, setAttendanceBusy] = useState(false);
  const [chatText, setChatText] = useState("");
  const {
    data,
    isLoading: dataLoading,
    error: dataError,
    refetch: retryData,
  } = useQuery({
    queryKey: ["match", matchId, user?.id],
    refetchInterval: 15000,
    queryFn: async () => {
      const [m, events, pred, att, plan, chat] = await Promise.all([
        supabase.from("matches").select("*").eq("id", matchId).maybeSingle(),
        supabase
          .from("match_events")
          .select(
            `*,player:players!match_events_player_ref_id_fkey(id,name,name_he,image_url,goal_name,goal_api_id),secondary_player:players!match_events_secondary_player_ref_id_fkey(id,name,name_he,image_url,goal_name,goal_api_id)`,
          )
          .eq("match_id", matchId)
          .order("minute"),
        user
          ? supabase
              .from("predictions")
              .select("*")
              .eq("match_id", matchId)
              .eq("user_id", user.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        user
          ? supabase
              .from("match_attendance")
              .select("match_id")
              .eq("match_id", matchId)
              .eq("user_id", user.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        user
          ? supabase
              .from("match_arrival_plans")
              .select("match_id")
              .eq("match_id", matchId)
              .eq("user_id", user.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        supabase
          .from("chat_messages")
          .select("*")
          .eq("match_id", matchId)
          .is("removed_at", null)
          .order("created_at", { ascending: false })
          .limit(150),
      ]);
      assertResults(m, events, pred, att, plan, chat);
      const profiles = await publicProfiles((chat.data ?? []).map((x) => x.author_id));
      return {
        match: m.data as Match | null,
        events: events.data ?? [],
        prediction: pred.data,
        attended: m.data?.status==="scheduled"?!!plan.data:!!att.data,
        chat: [...(chat.data ?? [])].filter((m) => !blockedChat(m.body)).reverse(),
        profiles,
      };
    },
  });
  const refreshProvider =
    data?.match?.status === "live" ||
    (data?.match?.status === "scheduled" &&
      Math.abs(Date.parse(data.match.kickoff) - Date.now()) < 90 * 60000);
  const liveDetails = useFootballData("match", matchId, !!refreshProvider);

  useEffect(() => {
    if (data?.match)
      savePublicSnapshot(publicMatchSnapshot(data.match, data.events), getPublicStorage());
  }, [data]);
  if (dataLoading || dataError)
    return (
      <AppShell title="מרכז המשחק">
        <QueryFeedback loading={dataLoading} error={dataError} retry={retryData} />
      </AppShell>
    );
  if (!data?.match)
    return (
      <AppShell title="מרכז המשחק">
        <p className="panel p-4 text-muted-foreground">המשחק לא נמצא.</p>
      </AppShell>
    );
  const { match, events, prediction, attended } = data;
  const state = matchState(match);
  const stats = normalizeStats(match.stats);
  const canPredict =
    (state === "upcoming" || state === "matchday") && Date.parse(match.kickoff) > Date.now();

  async function toggleAttend() {
    if (!user || attendanceBusy) return;
    setAttendanceBusy(true);
    try {
      const supported =
        profile?.favorite_club_id &&
        [match.home_club_id, match.away_club_id].includes(profile.favorite_club_id)
          ? profile.favorite_club_id
          : null;
      const result = attended
        ? await supabase
            .from(match.status==="scheduled"?"match_arrival_plans":"match_attendance")
            .delete()
            .eq("match_id", matchId)
            .eq("user_id", user.id)
        : await supabase
            .from(match.status==="scheduled"?"match_arrival_plans":"match_attendance")
            .insert({ match_id: matchId, user_id: user.id, supported_club_id: supported });
      if (result.error) throw result.error;
      toast.success(
        attended
          ? "הסימון בוטל"
          : match.status === "scheduled"
            ? "סימנת שתגיע למשחק"
            : "סימנת שהיית במשחק",
      );
      qc.invalidateQueries({ queryKey: ["match", matchId] });
    } catch (error) {
      toast.error(userError(error, "סימון הנוכחות לא נשמר כרגע. אפשר לנסות שוב."));
    } finally {
      setAttendanceBusy(false);
    }
  }
  async function sendChat() {
    if (!user || !chatText.trim()) return;
    if (blockedChat(chatText)) {
      toast.error(chatWarning);
      return;
    }
    try {
      const { error } = await supabase
        .from("chat_messages")
        .insert({ match_id: matchId, club_id: null, author_id: user.id, body: chatText.trim() });
      if (error?.message === "match_chat_language") {
        toast.error(chatWarning);
        return;
      }
      if (error) throw error;
      setChatText("");
      qc.invalidateQueries({ queryKey: ["match", matchId] });
    } catch (error) {
      toast.error(userError(error, "ההודעה לא נשלחה. הטקסט נשאר בתיבה ואפשר לנסות שוב."));
    }
  }

  return (
    <AppShell title="מרכז המשחק">
      <div className="space-y-4">
        <NextMatchCard match={match} />
        <MatchStadiumLink name={match.stadium} />
        {match.status !== "finished" && (
          <MatchWinnerPoll
            matchId={matchId}
            userId={user?.id}
            homeName={match.home_name || "בית"}
            awayName={match.away_name || "חוץ"}
            open={canPredict}
          />
        )}
        <MatchLivePanels
          key={match.id + match.status}
          match={match}
          events={events}
          fallback={stats}
          data={liveDetails.data}
          homeName={match.home_name || "בית"}
          awayName={match.away_name || "חוץ"}
        />
        {minute80(match, events, providerRows((liveDetails.data as any)?.commentary)) && (
          <MatchMotm key={match.id} match={match} userId={user?.id} />
        )}
        <FanGuesses match={match} userId={user?.id} favoriteClubId={profile?.favorite_club_id} />
        {prediction && (
          <p className="text-xs text-muted-foreground">
            ניחוש התוצאה השמור שלך: {match.home_name} {prediction.home_score} · {match.away_name}{" "}
            {prediction.away_score}
          </p>
        )}
        {(state === "live" || state === "finished") && (
          <MatchTimeline events={events} match={match} />
        )}
        <PersonalMatchTools match={match} userId={user?.id} profile={profile} />
        {["scheduled", "live", "finished"].includes(match.status) && (
          <Button
            disabled={attendanceBusy || !user}
            variant={attended ? "club" : "clubSoft"}
            size="xl"
            onClick={toggleAttend}
          >
            🏟️{" "}
            {attendanceBusy
              ? "שומר…"
              : (match.status === "scheduled" ? "אגיע למשחק" : "הייתי שם") +
                (attended ? " ✓ · ביטול" : "")}
          </Button>
        )}
        {liveDetails.isFetching && (
          <p className="text-xs text-muted-foreground">מעדכן נתוני משחק…</p>
        )}

        <MatchHistory match={match} />
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-bold">צ׳אט המשחק</h2>
            <span className="text-[10px] text-muted-foreground">שני מחנות האוהדים</span>
          </div>
          <div className="panel max-h-[420px] overflow-y-auto p-3">
            {data.chat.length === 0 && (
              <p className="p-3 text-center text-xs text-muted-foreground">
                עוד אין הודעות. תהיה הראשון.
              </p>
            )}
            {data.chat.map((m) => {
              const p = data.profiles.get(m.author_id);
              return (
                <div key={m.id} className="border-b border-border py-2 last:border-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-club">
                      {p?.display_name || p?.username || "אוהד"}
                    </span>
                    {p?.favorite_club_id && <span className="size-2 rounded-full bg-club/60" />}
                  </div>
                  <p className="text-sm">{m.body}</p>
                  <RemoveMessage
                    id={m.id}
                    clubs={[match.home_club_id, match.away_club_id]}
                    queryKey={["match", matchId]}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-2">
            <Input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="כתוב הודעה..."
              onKeyDown={(e) => {
                if (e.key === "Enter") sendChat();
              }}
            />
            <Button variant="club" onClick={sendChat}>
              שלח
            </Button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

function normalizeStats(raw: unknown): Record<string, [number, number]> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, [number, number]> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (Array.isArray(v) && v.length >= 2) {
      const h = finiteNumber(v[0]),
        a = finiteNumber(v[1]);
      if (h !== null && a !== null) out[k] = [h, a];
    }
  }
  return out;
}

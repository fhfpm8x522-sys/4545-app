import { recentForm } from "@/lib/form.mjs";
import { clubSnapshot } from "@/lib/league-stats";
import {userError} from '@/lib/user-errors.mjs';
import { nextMatch } from "@/lib/runtime-utils.mjs";
import { toast } from "sonner";
import { assertResults } from "@/lib/runtime-utils.mjs";
import { QueryFeedback } from "@/components/query-feedback";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app-shell";
import { NextMatchCard, type Match } from "@/components/next-match-card";
import { SongWidget } from "@/components/song-widget";
import { useProfile, useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "45:45 — הקבוצה שלי עכשיו" }, { name: "description", content: "המשחק הבא, החדשות, הסקרים והיציע של הקבוצה שלך." }] }),
  component: Home,
});

function Home() {
  const { user } = useSession();
  const { data: profile } = useProfile(user?.id);
  const club = profile?.club;
  const clubId = club?.id;

  const { data, isLoading: dataLoading, error: dataError, refetch: retryData } = useQuery({
    queryKey: ["home", clubId],
    enabled: !!clubId,
    refetchInterval: 30000,
    queryFn: async () => {
      const [next, news, poll, standing, history] = await Promise.all([
        supabase.from("matches").select("*").or(`home_club_id.eq.${clubId},away_club_id.eq.${clubId}`).in("status", ["scheduled", "live"]).order("kickoff"),
        supabase.from("news_items").select("id,title,image_url,source_name,published_at,official,summary,category").eq("club_id", clubId!).eq("status", "published").order("published_at", { ascending: false }).limit(4),
        supabase.from("polls").select("*").eq("club_id", clubId!).eq("status", "published").order("created_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("club_standings").select("*").eq("club_id", clubId!).maybeSingle(),
        supabase.from("club_history").select("*").eq("club_id", clubId!).order("event_date", { ascending: false }).limit(100),
      ]);
      assertResults(next, news, poll, standing, history);
      const today = new Date();
      const moment = (history.data ?? []).find((m) => {
        const d = new Date(`${m.event_date}T12:00:00`);
        return d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
      }) ?? null;
      return { next: nextMatch((next.data ?? []) as Match[]), news: news.data ?? [], poll: poll.data, standing: standing.data, moment };
    },
  });

  const results = useQuery({
    queryKey: ["recent-form", clubId],
    enabled: !!clubId,
    refetchInterval: 60000,
    queryFn: async () => {
      const rows = await supabase.from("matches")
        .select("home_club_id,away_club_id,status,home_score,away_score,kickoff")
        .or(`home_club_id.eq.${clubId},away_club_id.eq.${clubId}`)
        .eq("status","finished").not("home_score","is",null).not("away_score","is",null)
        .lte("kickoff",new Date().toISOString()).order("kickoff",{ascending:false}).limit(5);
      assertResults(rows);
      return recentForm(rows.data ?? [], clubId!);
    },
  });
  const standing = (clubId && clubSnapshot(clubId)) || data?.standing;
  const badges = { "ת": ["תיקו","bg-amber-400"], "נ": ["ניצחון","bg-green-600"], "ה": ["הפסד","bg-rose-500"] };
  if (dataLoading || dataError) return <AppShell><QueryFeedback loading={dataLoading} error={dataError} retry={retryData} /></AppShell>;
  return <AppShell>
    {club && <div className="mb-4 flex items-center gap-3">
      {club.crest_url ? <img src={club.crest_url} alt="" className="size-10 object-contain" /> : <span className="h-8 w-1.5 rounded-full bg-club" />}
      <div><p className="text-xs text-muted-foreground">הקבוצה שלי עכשיו</p><h1 className="text-xl font-black">{club.name_he}</h1></div>
    </div>}

    <div className="space-y-4">
      {data?.next ? <NextMatchCard match={data.next} /> : <div className="panel club-gradient p-6 text-center text-sm text-muted-foreground">עוד לא פורסם המשחק הבא.</div>}
      {club && standing && <section className="panel p-4" dir="rtl">
        <h2 className="font-bold">{club.name_he} · מקום {standing.position ?? "—"} · {standing.points ?? "—"} נק׳</h2>
        <div className="mt-1 text-xs text-muted-foreground">{standing.played ?? "—"} משחקי ליגה</div>
        <div className="mt-3 border-t border-border pt-3 text-sm font-semibold">5 משחקים אחרונים</div>
        {results.data?.length ? <ol dir="ltr" className="mt-2 flex justify-center gap-3">
          {results.data.map((r,i)=><li key={i} className="text-center" aria-label={(i===0?"המשחק האחרון, ":"")+badges[r][0]}>
            <span className={cn("grid size-9 place-items-center rounded-full text-lg font-black text-white",badges[r][1])}>{r}</span>
            {i===0 && <span aria-hidden className="block leading-4 text-amber-400">←</span>}
          </li>)}
        </ol> : results.error ? <QueryFeedback error={results.error} retry={results.refetch} /> :
          <p className="text-xs text-muted-foreground">{results.isLoading ? "טוען תוצאות…" : "אין עדיין תוצאות זמינות"}</p>}
      </section>}
      {clubId && club && <SongWidget clubId={clubId} clubName={club.short_name_he || club.name_he} />}

      {data?.news[0] && <section className="panel p-5">
        <p className="text-[11px] font-bold tracking-wide text-club">45:45 עכשיו</p>
        <Link to="/article/$newsId" params={{ newsId: data.news[0].id }} className="mt-2 block">
          <p className="text-lg font-bold leading-snug">{data.news[0].title}</p>
          {data.news[0].summary && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{data.news[0].summary}</p>}
        </Link>
      </section>}



      <section>
        <div className="mb-2 flex items-center justify-between"><h2 className="font-bold">מה חדש בקבוצה?</h2><Link to="/news" className="text-xs text-club">לכל החדשות</Link></div>
        {data?.news.length ? <div className="space-y-2">{data.news.map((n) => <Link key={n.id} to="/article/$newsId" params={{ newsId: n.id }} className="panel flex gap-3 p-3">
          <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-surface-2">{n.image_url && <img src={n.image_url} alt="" loading="lazy" className="size-full object-cover" />}</div>
          <div className="min-w-0">{n.official && <span className="text-[10px] font-bold text-club">הודעה רשמית</span>}<p className="line-clamp-2 text-sm font-semibold">{n.title}</p><p className="mt-1 text-[11px] text-muted-foreground">{n.source_name || "45:45"}{n.published_at && ` · ${new Date(n.published_at).toLocaleDateString("he-IL")}`}</p></div>
        </Link>)}</div> : <p className="panel p-4 text-sm text-muted-foreground">עדיין אין ידיעות שפורסמו.</p>}
      </section>

      {data?.poll && user && <PollCard poll={data.poll} userId={user.id} />}
      {data?.moment && <section className="panel p-5"><p className="text-[11px] font-bold tracking-wide text-club">היום במועדון</p><p className="mt-2 font-bold">{data.moment.title}</p>{data.moment.body && <p className="mt-1 text-sm text-muted-foreground">{data.moment.body}</p>}</section>}
    </div>
  </AppShell>;
}

type PollOption = { key: string; label: string; index: number };
function PollCard({ poll, userId }: { poll: { id: string; question: string; options: unknown }; userId: string }) {
  const qc = useQueryClient();
  const options: PollOption[] = (Array.isArray(poll.options) ? poll.options : []).map((o: unknown, index: number) => {
    if (typeof o === "string") return { key: String(index), label: o, index };
    const obj = (o ?? {}) as Record<string, unknown>;
    return { key: String(obj["key"] ?? index), label: String(obj["label"] ?? obj["text"] ?? `אפשרות ${index + 1}`), index };
  });
  const { data: votes } = useQuery({ queryKey: ["poll-votes", poll.id], queryFn: async () => (await supabase.from("poll_votes").select("user_id,option_index").eq("poll_id", poll.id)).data ?? [] });
  const mine = votes?.find((v) => v.user_id === userId)?.option_index;
  const total = votes?.length ?? 0;
  async function vote(index: number) {
    const {error} = await supabase.from("poll_votes").upsert({ poll_id: poll.id, user_id: userId, option_index: index }, { onConflict: "poll_id,user_id" });
    if(error){ toast.error(userError(error,"ההצבעה לא נשמרה והסיבה המדויקת אינה זמינה. רענן את הסקר ונסה שוב אם הוא עדיין פתוח.")); return; }
    qc.invalidateQueries({ queryKey: ["poll-votes", poll.id] });
  }
  return <section className="panel p-5"><p className="text-[11px] font-bold tracking-wide text-club">סקר</p><p className="mt-2 font-bold">{poll.question}</p><div className="mt-3 space-y-2">{options.map((o) => {
    const count = votes?.filter((v) => v.option_index === o.index).length ?? 0; const pct = total ? Math.round((count / total) * 100) : 0;
    return <button key={o.key} onClick={() => vote(o.index)} className={cn("relative w-full overflow-hidden rounded-xl border px-4 py-2.5 text-right text-sm", mine === o.index ? "border-club" : "border-border")}>
      {mine != null && <span className="absolute inset-y-0 right-0 bg-club/15" style={{ width: `${pct}%` }} />}<span className="relative flex justify-between"><span>{o.label}</span>{mine != null && <span className="text-muted-foreground">{pct}%</span>}</span>
    </button>;
  })}</div></section>;
}

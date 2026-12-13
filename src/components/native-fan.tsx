import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { clubSnapshot } from "@/lib/league-stats";
import { assertResults } from "@/lib/runtime-utils.mjs";
import { timeline } from "@/lib/fan-timeline.mjs";
import type { Club, Match } from "@/lib/app-types";

function bridge() {
  return typeof window === "undefined"
    ? undefined
    : (
        window as Window & {
          webkit?: {
            messageHandlers?: { fan4545?: { postMessage: (text: string) => Promise<string> } };
          };
        }
      ).webkit?.messageHandlers?.fan4545;
}
function send(action: string, clubID?: string, payload = {}) {
  return bridge()!.postMessage(JSON.stringify({ action, clubID, ...payload }));
}
if (bridge())
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && !session))
      void send("clear").catch(() => {});
  });
export function WidgetSyncStatus({ club }: { club?: Club | null | undefined }) {
  const [status, setStatus] = useState("");
  const id = club?.id;
  useEffect(() => {
    if (!bridge() || !id) return;
    let active = true;
    setStatus("");
    send("syncStatus", id)
      .then((value) => {
        if (active && (value === "shared" || value === "manual")) setStatus(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [id]);
  if (!status || !club) return null;
  return (
    <section className="panel mt-4 space-y-2 p-5" aria-live="polite">
      <h2 className="font-bold">ווידג׳טים במסך הנעילה</h2>
      {status === "shared" ? (
        <p>
          הקבוצה לשיתוף היא <strong>{club.name_he}</strong>. כדי לעקוב אחרי הבחירה שלך כאן, בחרו
          ״מהאפליקציה״ בעריכת הווידג׳ט.
        </p>
      ) : (
        <p>
          האייפון לא נתן גישה לאחסון המשותף. בעריכת כל ווידג׳ט בחרו <strong>{club.name_he}</strong>{" "}
          באופן ידני.
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        לשורה אחת, לחצו לחיצה ארוכה על מסך הנעילה, בחרו בהתאמה אישית והקישו על התאריך מעל השעון.
      </p>
    </section>
  );
}
export function NativeFan({ club }: { club?: Club | null }) {
  return bridge() && club ? <Feed key={club.id} club={club} /> : null;
}
function Feed({ club }: { club: Club }) {
  const id = club.id;
  const [active, setActive] = useState("");
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let mounted = true;
    send("select", id)
      .then((value) => {
        if (mounted) {
          setActive(value);
          setReady(true);
        }
      })
      .catch(() => setFailed(true));
    return () => {
      mounted = false;
    };
  }, [id]);
  const matches = useQuery({
    queryKey: ["fan-games", id, active],
    enabled: ready,
    refetchInterval: active ? 20000 : 60000,
    queryFn: async () => {
      const filter = "home_club_id.eq." + id + ",away_club_id.eq." + id;
      const fields =
        "id,home_name,away_name,home_club_id,away_club_id,kickoff,status,home_score,away_score";
      const [past, next, live] = await Promise.all([
        supabase
          .from("matches")
          .select(fields)
          .or(filter)
          .eq("status", "finished")
          .not("home_score", "is", null)
          .not("away_score", "is", null)
          .order("kickoff", { ascending: false })
          .limit(5),
        supabase
          .from("matches")
          .select(fields)
          .or(filter)
          .eq("status", "scheduled")
          .gt("kickoff", new Date().toISOString())
          .order("kickoff")
          .limit(3),
        supabase
          .from("matches")
          .select(fields)
          .or(filter)
          .eq("status", "live")
          .order("kickoff", { ascending: false })
          .limit(1),
      ]);
      assertResults(past, next, live);
      return [...(live.data ?? []), ...(past.data ?? []), ...(next.data ?? [])] as Match[];
    },
  });
  const info = useQuery({
    queryKey: ["fan-content", id],
    enabled: ready,
    refetchInterval: 300000,
    queryFn: async () => {
      const [table, songs, plan] = await Promise.all([
        supabase.from("club_standings").select("*").eq("club_id", id).maybeSingle(),
        supabase
          .from("chants")
          .select("id,line,enabled")
          .eq("club_id", id)
          .eq("enabled", true)
          .order("sort_order"),
        supabase
          .from("widget_schedule")
          .select("chant_id,slot_time,override_date,enabled")
          .eq("club_id", id)
          .eq("enabled", true),
      ]);
      assertResults(table, songs, plan);
      return {
        standing: clubSnapshot(id) || table.data,
        chants: songs.data ?? [],
        slots: plan.data ?? [],
      };
    },
  });
  useEffect(() => {
    if (ready && info.data && matches.data) {
      const entries = timeline({ club, ...info.data, matches: matches.data });
      void send("widgets", id, { entries })
        .then(() => setFailed(false))
        .catch(() => setFailed(true));
    }
  }, [ready, club, info.data, matches.data, info.dataUpdatedAt]);
  const game = matches.data?.find((m) => (active ? m.id === active : m.status === "live"));
  async function sync(action: string, m?: Match) {
    try {
      const value = await send(
        action,
        id,
        m
          ? {
              match: { matchID: m.id, home: m.home_name, away: m.away_name },
              state: {
                homeScore: m.home_score,
                awayScore: m.away_score,
                phase: m.status === "finished" ? "סיום" : "בשידור חי",
              },
            }
          : {},
      );
      setActive(value);
    } catch {
      if (action === "start" || action === "stop")
        toast.error("בדקו שפעילויות בזמן אמת מופעלות בהגדרות האייפון");
    }
  }
  const valid =
    game?.home_name && game.away_name && game.home_score != null && game.away_score != null;
  useEffect(() => {
    if (!active || !matches.data || matches.isFetching || matches.error) return;
    if (!game || game.status === "scheduled") void sync("stop");
    else if (valid) void sync(game.status === "finished" ? "finish" : "update", game);
  }, [active, matches.dataUpdatedAt, matches.isFetching]);
  if (failed) return <p role="status">לא ניתן לסנכרן את הווידג׳טים כרגע</p>;
  if (!active && (!valid || game?.status !== "live")) return null;
  return (
    <button
      className="panel mb-3 w-full p-3 text-sm font-bold"
      onClick={() => (active ? sync("stop") : sync("start", game))}
    >
      {active ? "הפסקת מעקב במסך הנעילה" : "מעקב אחרי המשחק במסך הנעילה"} · Live Activity
    </button>
  );
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useSession, useStaffMemberships } from "@/lib/session";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
function useModerator(clubs: string[], news = false) {
  const { user } = useSession();
  const { data } = useStaffMemberships(user?.id);
  return data?.some(
    (m) =>
      !m.suspended_at &&
      (["owner", "super_admin"].includes(m.role?.key || "") ||
        ((!news || ["club_manager", "news_editor"].includes(m.role?.key || "")) &&
          m.scopes.some((s) => clubs.includes(s.club_id)))),
  );
}
export function RemoveMessage({
  id,
  clubs,
  queryKey,
}: {
  id: any;
  clubs: any[];
  queryKey: string[];
}) {
  const qc = useQueryClient();
  if (!useModerator(clubs)) return null;
  return (
    <button
      className="py-2 text-xs text-red-400"
      onClick={async () => {
        if (!confirm("למחוק את ההודעה מהצ׳אט?")) return;
        const { error } = await supabase.rpc("remove_chat_message", { p_id: id });
        if (error) return void toast.error("אין אפשרות למחוק את ההודעה כרגע");
        await qc.invalidateQueries({ queryKey });
      }}
    >
      מחיקת הודעה
    </button>
  );
}
export function Buzz({ match }: { match: any }) {
  const can = useModerator([match.home_club_id, match.away_club_id], true);
  const q = useQuery({
    queryKey: ["match-buzz", match.id],
    refetchInterval: 60000,
    queryFn: async () => {
      const r = await supabase
        .rpc("match_buzz", { p_match: match.id })
        .order("published_at", { ascending: false });
      if (r.error) throw r.error;
      return r.data ?? [];
    },
  });
  return (
    <div className="space-y-2">
      {!q.data?.length ? (
        <p className="panel p-4 text-sm">
          {q.isLoading
            ? "טוען כתבות…"
            : q.error
              ? "טעינת הכתבות נכשלה"
              : "עדיין אין כתבות שאושרו למשחק הזה."}
        </p>
      ) : (
        q.data.map((n: any) => (
          <article key={n.id} className="panel p-4">
            <Link className="block font-bold" to="/article/$newsId" params={{ newsId: n.id }}>
              {n.title}
            </Link>
            <small>{n.source_name}</small>
            {can && (
              <button
                className="block py-2 text-xs text-red-400"
                onClick={async () => {
                  if (!confirm("להסיר מהבאזז של המשחק הזה בלבד? הכתבה תישאר בחדשות.")) return;
                  const r = await supabase.rpc("hide_match_buzz", {
                    p_match: match.id,
                    p_news: n.id,
                  });
                  if (r.error) return void toast.error("לא ניתן להסיר את הכתבה מהבאזז");
                  await q.refetch();
                }}
              >
                הסרה מהבאזז
              </button>
            )}
          </article>
        ))
      )}
    </div>
  );
}

import { directory } from "@/lib/venues";
import { useSession, useProfile } from "@/lib/session";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app-shell";
import { Input } from "@/components/ui/input";
import { QueryFeedback } from "@/components/query-feedback";
export const Route = createFileRoute("/stadiums")({
  validateSearch: (raw: Record<string, unknown>): { abroad?: boolean; term?: string } => ({
    ...(raw["abroad"] === true ? { abroad: true } : {}),
    ...(typeof raw["term"] === "string" ? { term: raw["term"] } : {}),
  }),
  head: () => ({ meta: [{ title: "אצטדיונים — 45:45" }] }),
  component: Stadiums,
});
function Stadiums() {
  const { user } = useSession();
  const { data: profile } = useProfile(user?.id);
  const { abroad, term: search = "" } = Route.useSearch();
  const local = !abroad;
  const navigate = Route.useNavigate();
  const filter = (foreign: boolean, text: string) =>
    void navigate({
      search: { ...(foreign ? { abroad: true } : {}), ...(text ? { term: text } : {}) },
      replace: true,
      resetScroll: false,
    });
  const q = useQuery({
    queryKey: ["stadiums"],
    queryFn: async () => {
      const r = await supabase.from("stadiums").select("*").order("name_he");
      if (r.error) throw r.error;
      return r.data ?? [];
    },
  });
  const rows = directory(q.data ?? [], local, search, profile?.club?.name_he ?? "");
  return (
    <AppShell title="אצטדיונים וגלריות אוהדים">
      <div dir="rtl" className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1">
        {["בארץ", "בחו״ל"].map((label, i) => (
          <button
            key={label}
            aria-pressed={local === (i === 0)}
            className="rounded-xl p-3 font-bold aria-pressed:bg-club aria-pressed:text-white"
            onClick={() => {
              filter(i === 1, "");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <Input
        className="my-4"
        aria-label="חיפוש לפי קבוצה או אצטדיון"
        placeholder="חיפוש לפי קבוצה, אצטדיון או עיר…"
        value={search}
        onChange={(e) => filter(!local, e.target.value)}
      />
      <QueryFeedback loading={q.isLoading} error={q.error} retry={q.refetch} />
      <div dir="rtl" className="grid grid-cols-2 gap-3">
        {rows.map((s) => (
          <Link
            to="/stadium/$stadiumId"
            params={{ stadiumId: s.id }}
            key={s.id}
            className="panel overflow-hidden"
          >
            {s.exterior_image_url && (
              <img
                onError={(e) => {
                  e.currentTarget.hidden = true;
                  e.currentTarget.nextElementSibling?.removeAttribute("hidden");
                }}
                loading="lazy"
                src={s.exterior_image_url}
                alt={s.name_he}
                className="aspect-video w-full object-cover"
              />
            )}
            <div
              hidden={!!s.exterior_image_url}
              className="[&[hidden]]:hidden grid aspect-video place-items-center bg-club/10 text-4xl"
              aria-label="תמונת חוץ טרם אומתה"
            >
              🏟️
            </div>
            <div className="p-3">
              <h2 className="font-bold">{s.name_he}</h2>
              <p className="mt-1 text-xs text-foreground/85">{s.clubs.join(", ")}</p>
              <p className="text-[11px] text-muted-foreground">
                {[s.city, s.country].filter(Boolean).join(" · ")}
              </p>
              {!s.exterior_image_url && (
                <small className="text-muted-foreground">תמונת חוץ תתווסף לאחר אימות</small>
              )}
            </div>
          </Link>
        ))}
      </div>
      {!q.isLoading && !q.isError && !rows.length && (
        <p className="panel p-4 text-sm">לא נמצאו אצטדיונים.</p>
      )}
    </AppShell>
  );
}

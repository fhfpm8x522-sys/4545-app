import { BackButton } from "@/components/back-button";
import { oneRelation } from "@/lib/runtime-utils.mjs";
import { createFileRoute, Link, useRouterState, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession, useStaffMemberships, useProfile } from "@/lib/session";
import { AdminContext } from "@/lib/admin";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "ניהול — 45:45" }, { name: "robots", content: "noindex" }] }),
  component: AdminLayout,
});
const NAV = [
  { to: "/admin/photos", label: "גלריות לאישור", perm: "owner.override" },
  { to: "/admin/users", label: "משתמשים", perm: "users.view" },
  { to: "/admin/quality", label: "איכות נתונים", perm: "owner.override" },
  { to: "/admin", label: "דשבורד", perm: null },
  { to: "/admin/news", label: "חדשות ותור AI", perm: "news.review" },
  { to: "/admin/songs", label: "שירים ווידג׳ט", perm: "chants.manage" },
  { to: "/admin/clubs", label: "מועדונים", perm: "clubs.manage" },
  { to: "/admin/staff", label: "צוות והרשאות", perm: "staff.manage" },
] as const;

function AdminLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { user, loading } = useSession();
  const { data: memberships, isLoading } = useStaffMemberships(user?.id);
  const [clubId, setClubId] = useState<string | null>(null);
  const { data: adminProfile, isLoading: profileLoading } = useProfile(user?.id);
  const { data: rolePerms } = useQuery({
    queryKey: ["role-perms", user?.id],
    enabled: !!memberships?.length,
    queryFn: async () =>
      (await supabase.from("role_permissions").select("role_id,permission:permissions(key)"))
        .data ?? [],
  });
  const { data: clubs } = useQuery({
    queryKey: ["admin-clubs"],
    enabled: !!memberships?.length,
    queryFn: async () =>
      (await supabase.from("clubs").select("id,name_he,active").order("name_he")).data ?? [],
  });
  useEffect(() => {
    if (loading || isLoading) return;
    if (!user || !memberships?.length) navigate({ to: "/", replace: true });
  }, [loading, isLoading, user, memberships, navigate]);
  const ms = memberships ?? [];
  const isOwner = ms.some((m) => m.role?.key === "owner" || m.role?.key === "super_admin");
  const scopedClubs = useMemo(() => {
    if (isOwner) return clubs ?? [];
    const ids = new Set(ms.flatMap((m) => m.scopes?.map((s) => s.club_id) ?? []));
    return (clubs ?? []).filter((c) => ids.has(c.id));
  }, [clubs, ms, isOwner]);
  useEffect(() => {
    if (!scopedClubs.some((c) => c.id === clubId) && !profileLoading && scopedClubs[0])
      setClubId(
        scopedClubs.find((c) => c.id === adminProfile?.favorite_club_id)?.id ?? scopedClubs[0].id,
      );
  }, [clubId, scopedClubs, profileLoading, adminProfile?.favorite_club_id]);
  const permissions = useMemo(() => {
    const set = new Set<string>();
    for (const m of ms) {
      if (!m.scopes?.some((x) => x.club_id === clubId)) continue;
      for (const rp of rolePerms ?? [])
        if (rp.role_id === m.role_id) {
          const permission = oneRelation(rp.permission);
          if (permission?.key) set.add(permission.key);
        }
    }
    return set;
  }, [ms, rolePerms, clubId]);
  if (!user || !memberships?.length) return null;
  const can = (p: string) => isOwner || permissions.has(p);
  return (
    <AdminContext.Provider
      value={{ userId: user.id, clubId, setClubId, memberships: ms, permissions, can }}
    >
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
            <BackButton />
            <Link to="/" className="display-title text-2xl text-club">
              45:45
            </Link>
            <span className="text-xs text-muted-foreground">ADMIN</span>
            <select
              className="mr-auto rounded-full border border-border bg-surface px-4 py-1.5 text-sm"
              value={clubId ?? ""}
              onChange={(e) => setClubId(e.target.value)}
            >
              {scopedClubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name_he}
                </option>
              ))}
            </select>
          </div>
          <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2 hide-scrollbar">
            {NAV.filter((n) => !n.perm || can(n.perm)).map((n) => (
              <Link
                key={n.to}
                to={n.to}
                activeOptions={{ exact: n.to === "/admin" }}
                className="shrink-0 rounded-full px-3 py-1.5 text-sm text-muted-foreground"
                activeProps={{ className: "bg-club/15 text-club" }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
        </header>
        {(isOwner ||
          ["community.moderate", "players.manage", "polls.manage", "matches.manage"].some(can)) && (
          <div className="mx-auto max-w-6xl px-4 pt-3">
            <a
              className="text-sm text-club underline"
              href={`${import.meta.env.BASE_URL}admin-full/`}
            >
              כלי ניהול נוספים לפי ההרשאות שלי
            </a>
          </div>
        )}
        <main className="mx-auto max-w-6xl px-4 py-6">
          {scopedClubs.some((c) => c.id === clubId) ? (
            NAV.some((n) => path.replace(/\/$/, "").endsWith(n.to) && (!n.perm || can(n.perm))) ? (
              <Outlet />
            ) : (
              <Link to="/admin">חזרה לניהול</Link>
            )
          ) : (
            <p className="text-muted-foreground">טוען…</p>
          )}
        </main>
      </div>
    </AdminContext.Provider>
  );
}

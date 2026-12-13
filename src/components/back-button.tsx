import { useRouter, useRouterState } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

export function BackButton() {
  const router = useRouter();
  const path = useRouterState({ select: (s) => s.location.pathname }).replace(/\/+$/, "");
  if (!path || path === import.meta.env.BASE_URL.replace(/\/+$/, "")) return null;
  function back() {
    if (router.history.canGoBack()) {
      router.history.back();
      return;
    }
    const to = path.includes("/stadium/")
      ? "/stadiums"
      : path.includes("/match/")
        ? "/matches"
        : path.includes("/article/")
          ? "/news"
          : path.includes("/clubs/")
            ? "/clubs"
            : path.includes("/admin/")
              ? "/admin"
              : "/";
    void router.navigate({ to, replace: true });
  }
  return (
    <button
      type="button"
      dir="rtl"
      onClick={back}
      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 text-sm font-semibold text-foreground hover:bg-muted active:bg-muted focus-visible:ring-2 focus-visible:ring-club"
    >
      <ArrowRight aria-hidden="true" className="size-5" />
      חזור
    </button>
  );
}

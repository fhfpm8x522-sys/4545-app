import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

function entry(doc: Document) {
  const src = doc
    .querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]')
    ?.getAttribute("src");
  return src?.match(/\/assets\/index-([a-zA-Z0-9_-]+)\.js$/)?.[1];
}
function reload() {
  sessionStorage.setItem("4545-pages-route", location.pathname + location.search + location.hash);
  location.replace(import.meta.env.BASE_URL + "?app_reload=" + Date.now());
}
function useVersion() {
  return useQuery({
    queryKey: ["app-entry-version"],
    enabled: import.meta.env.VITE_STATIC_PAGES === "true",
    staleTime: 30000,
    refetchOnWindowFocus: "always",
    refetchInterval: 300000,
    retry: false,
    queryFn: async () => {
      const r = await fetch(import.meta.env.BASE_URL + "?check_version=" + Date.now(), {
        cache: "no-store",
        referrerPolicy: "no-referrer",
      });
      if (!r.ok) throw Error("Version check failed");
      const version = entry(new DOMParser().parseFromString(await r.text(), "text/html"));
      if (!version) throw Error("Missing app entry");
      return version;
    },
  });
}
export function UpdateNotice() {
  const q = useVersion();
  const [dismissed, hide] = useState("");
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { refetch } = q;
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") void refetch({ cancelRefetch: false });
    };
    window.addEventListener("pageshow", check);
    return () => window.removeEventListener("pageshow", check);
  }, [refetch]);
  if (!q.data || q.data === entry(document) || dismissed === q.data || path.endsWith("/me"))
    return null;
  return (
    <aside
      dir="rtl"
      className="fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md items-center gap-2 rounded-2xl border border-club bg-background p-3 text-sm shadow-xl"
    >
      <span className="flex-1">גרסה חדשה זמינה. שמרו שינויים לפני הרענון.</span>
      <button className="rounded-full bg-club px-3 py-2 font-bold text-white" onClick={reload}>
        עדכון עכשיו
      </button>
      <button className="p-2" onClick={() => hide(q.data!)}>
        אחר כך
      </button>
    </aside>
  );
}
export function UpdateSettings() {
  const q = useVersion();
  if (import.meta.env.VITE_STATIC_PAGES !== "true") return null;
  const current = entry(document);
  const newer = q.data && q.data !== current;
  return (
    <section className="panel mt-4 space-y-2 p-4 text-sm">
      <h2 className="font-bold">עדכוני האפליקציה</h2>
      <p>
        גרסת הממשק במכשיר <bdi>{current}</bdi>
      </p>
      <p role="status">
        {q.isFetching
          ? "בודק עדכונים…"
          : q.isError
            ? "לא ניתן לבדוק עדכונים כרגע"
            : newer
              ? "זמינה גרסה חדשה"
              : q.data
                ? "הממשק מעודכן"
                : ""}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          className="rounded-full border px-4 py-2"
          disabled={q.isFetching}
          onClick={() => void q.refetch()}
        >
          בדיקת עדכונים
        </button>
        <button
          className="rounded-full bg-club px-4 py-2 text-white"
          onClick={() => {
            if (!navigator.onLine) {
              toast.error("יש להתחבר לאינטרנט");
              return;
            }
            reload();
          }}
        >
          {newer ? "עדכון עכשיו" : "טעינה מחדש"}
        </button>
      </div>
    </section>
  );
}

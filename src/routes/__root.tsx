import {UpdateNotice} from "@/components/app-update";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import {userError} from '@/lib/user-errors.mjs';

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="display-title text-7xl text-club">404</h1>
        <h2 className="mt-4 text-xl font-semibold">הדף לא נמצא</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          העמוד שחיפשת לא קיים או הועבר.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-full bg-club px-5 py-2.5 text-sm font-semibold text-club-foreground"
          >
            חזרה לבית
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const staleVersion = /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk.*failed/i.test(String(error));
  function loadCurrentVersion() {
    // Keep the private verification fragment in this tab's storage; never put it in a server request.
    sessionStorage.setItem('4545-pages-route', location.pathname + location.search + location.hash);
    location.replace(`${import.meta.env.BASE_URL}?app_reload=${Date.now()}`);
  }
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  useEffect(() => {
    if (!staleVersion || import.meta.env.VITE_STATIC_PAGES !== 'true') return;
    const previous = Number(sessionStorage.getItem('4545-chunk-reload-at') ?? 0);
    if (Date.now() - previous < 60000) return;
    sessionStorage.setItem('4545-chunk-reload-at', String(Date.now()));
    loadCurrentVersion();
  }, [staleVersion]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight">הדף לא נטען</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {staleVersion ? 'קובצי הגרסה הקודמת כבר אינם זמינים אחרי עדכון האתר. נטען את הגרסה העדכנית כדי להמשיך.' : userError(error,'הדף לא נטען כרגע. אפשר לנסות שוב או לחזור לבית.','load')}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              if (staleVersion && import.meta.env.VITE_STATIC_PAGES === 'true') { loadCurrentVersion(); return; }
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-full bg-club px-5 py-2.5 text-sm font-semibold text-club-foreground"
          >
            {staleVersion ? 'טעינת הגרסה העדכנית' : 'נסה שוב'}
          </button>
          <a
            href={import.meta.env.BASE_URL}
            className="inline-flex items-center justify-center rounded-full border border-border px-5 py-2.5 text-sm font-medium"
          >
            חזרה לבית
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "45:45 — חיים את הקבוצה." },
      {
        name: "description",
        content: "45:45 היא העולם הדיגיטלי של הקבוצה שלך: משחקים, חדשות, סגל, שירי אוהדים והיציע.",
      },
      { name: "theme-color", content: "#111318" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "manifest", href: `${import.meta.env.BASE_URL}stadium-4545.webmanifest` },
      { rel: "apple-touch-icon", href: `${import.meta.env.BASE_URL}stadium-4545-180.png` },
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Anton&family=Heebo:wght@300;400;500;700;900&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  // The Pages entry already owns html/head/body. Nesting a second document
  // inside #root breaks native input events in Chromium-based webviews.
  if (import.meta.env.VITE_STATIC_PAGES === "true") return <>{children}</>;
  return (
    <html lang="he" dir="rtl">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(()=>{if(import.meta.env.VITE_STATIC_PAGES==='true'&&'serviceWorker' in navigator)navigator.serviceWorker.register(`${import.meta.env.BASE_URL}service-worker.js`,{scope:import.meta.env.BASE_URL}).catch(()=>{});},[]);

  return (
    <QueryClientProvider client={queryClient}>
      {import.meta.env.VITE_STATIC_PAGES === "true" && <HeadContent />}
      <Outlet />
      {import.meta.env.VITE_STATIC_PAGES === "true" && <UpdateNotice/>}
      <Toaster position="top-center" dir="rtl" />
    </QueryClientProvider>
  );
}

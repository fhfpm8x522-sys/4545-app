import { retryRead } from "./lib/retry-read.mjs";
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: typeof window === "undefined" ? false : retryRead } },
  });

  const router = createRouter({
    routeTree,
    basepath: import.meta.env.VITE_STATIC_PAGES === "true" ? import.meta.env.BASE_URL : "/",
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};

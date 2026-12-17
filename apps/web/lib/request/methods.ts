import type { HttpMethod } from "@/lib/store/w/tab.store.types";

/** Badge colours per HTTP method (text + tinted background). */
export const METHOD_STYLES: Record<HttpMethod, string> = {
  DELETE: "bg-red-500/10 text-red-600 dark:text-red-400",
  GET: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  HEAD: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
  OPTIONS: "bg-pink-500/10 text-pink-600 dark:text-pink-400",
  PATCH: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  POST: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  PUT: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
};

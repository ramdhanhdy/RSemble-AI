import { useSyncExternalStore } from "react";

export const go = (path: string) => {
  location.hash = `#/${path}`;
};

const watchHash = (changed: () => void) => {
  addEventListener("hashchange", changed);
  return () => removeEventListener("hashchange", changed);
};

/** The current page and the id after it, from an address such as `#/run/123`. */
export function useRoute(): { page: string; id: string } {
  const hash = useSyncExternalStore(watchHash, () => location.hash);
  const [page = "", id = ""] = hash.replace(/^#\//, "").split("/");
  return { page: page || "ask", id };
}

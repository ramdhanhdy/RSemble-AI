import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";

const systemLight = matchMedia("(prefers-color-scheme: light)");
const watchers = new Set<() => void>();

function current(): Theme {
  const chosen = localStorage.getItem("theme");
  if (chosen === "light" || chosen === "dark") return chosen;
  return systemLight.matches ? "light" : "dark";
}

function apply() {
  document.documentElement.dataset.theme = current();
  for (const changed of watchers) changed();
}

apply();
systemLight.addEventListener("change", apply);

/** The theme in use: the one chosen by hand, otherwise the one the system asks for. */
export function useTheme() {
  const theme = useSyncExternalStore((changed) => {
    watchers.add(changed);
    return () => watchers.delete(changed);
  }, current);
  const other: Theme = theme === "light" ? "dark" : "light";
  const switchTheme = () => {
    localStorage.setItem("theme", other);
    apply();
  };
  return { other, switchTheme };
}

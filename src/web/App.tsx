import { type ReactNode, useEffect } from "react";
import type { SettingsView } from "../shared/views.ts";
import { useLoad } from "./api.ts";
import { AskPage } from "./pages/Ask.tsx";
import { HistoryPage } from "./pages/History.tsx";
import { ModelsPage } from "./pages/Models.tsx";
import { RunPage } from "./pages/Run.tsx";
import { SetPage } from "./pages/Set.tsx";
import { SetRunPage } from "./pages/SetRun.tsx";
import { SetsPage } from "./pages/Sets.tsx";
import { Header } from "./parts/Header.tsx";
import { Spotlight } from "./parts/Spotlight.tsx";
import { useRoute } from "./route.ts";

const PAGES: Record<string, (id: string) => ReactNode> = {
  ask: () => <AskPage />,
  run: (id) => <RunPage id={id} />,
  sets: () => <SetsPage />,
  set: (id) => <SetPage id={id} />,
  "set-run": (id) => <SetRunPage id={id} />,
  history: () => <HistoryPage />,
  models: () => <ModelsPage />,
};

/** Mounted anew for every address, so each page starts fresh and at the top. */
function Page({ children }: { children: ReactNode }) {
  useEffect(() => {
    // Newer browsers return a promise here, which React would take for a clean-up function.
    void scrollTo(0, 0);
  }, []);
  return <main className="wrap">{children}</main>;
}

export function App() {
  const route = useRoute();
  const page = PAGES[route.page] ? route.page : "ask";
  const { data } = useLoad<SettingsView>("/settings");
  return (
    <>
      {data?.practice && <div className="note">Practice mode with built-in answers. No AI model is called.</div>}
      <Spotlight />
      <Header page={page} />
      <Page key={`${page}/${route.id}`}>{PAGES[page]!(route.id)}</Page>
    </>
  );
}

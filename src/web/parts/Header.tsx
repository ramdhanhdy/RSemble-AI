import { useTheme } from "../theme.ts";

const TABS = [
  { page: "ask", name: "Ask", also: ["run"] },
  { page: "sets", name: "Sets", also: ["set", "set-run"] },
  { page: "history", name: "History", also: [] as string[] },
  { page: "models", name: "Models", also: [] as string[] },
];

export function Header({ page }: { page: string }) {
  const { other, switchTheme } = useTheme();
  return (
    <header>
      <nav className="wrap" aria-label="Main">
        <span className="brand">RSemble</span>
        {TABS.map((tab) => (
          <a key={tab.page} className="tab" href={`#/${tab.page}`} aria-current={tab.page === page || tab.also.includes(page) ? "page" : undefined}>
            {tab.name}
          </a>
        ))}
        <button type="button" className="tab" onClick={switchTheme}>
          {other === "light" ? "Light" : "Dark"}
        </button>
      </nav>
    </header>
  );
}

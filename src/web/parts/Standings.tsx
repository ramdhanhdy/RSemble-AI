import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ScoredAnswer } from "../../shared/ranking.ts";
import { modelKey } from "../../shared/types.ts";

/** How long the standings stay in the judge's order, names hidden, before they sort themselves. */
const HELD = 1100;
const COUNT = 900;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts up to the score once, so the number arrives with the bar. */
function Points({ score, counting }: { score: number; counting: boolean }) {
  const [shown, setShown] = useState(counting ? 0 : score);
  useEffect(() => {
    if (!counting) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const part = Math.min(1, (now - start) / COUNT);
      setShown(score * (1 - (1 - part) ** 3));
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [score, counting]);
  return <span className="points">{shown.toFixed(1)}</span>;
}

/**
 * Every scored answer at a glance, best first. When the run has just finished, the rows first appear the way the judge
 * saw them, by letter and without names, and then take their places.
 */
export function Standings({ answers, fresh }: { answers: ScoredAnswer[]; fresh: boolean }) {
  const [opening] = useState(() => fresh && !still());
  const [open, setOpen] = useState(!opening);
  const list = useRef<HTMLOListElement>(null);
  const tops = useRef(new Map<Element, number>());

  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setOpen(true), HELD);
    return () => clearTimeout(timer);
  }, [open]);

  // Each row slides from where it was to where it now belongs.
  useLayoutEffect(() => {
    for (const row of list.current!.children) {
      const now = (row as HTMLElement).offsetTop;
      const before = tops.current.get(row) ?? now;
      tops.current.set(row, now);
      if (before !== now) {
        row.animate([{ transform: `translateY(${before - now}px)` }, { transform: "none" }], { duration: 900, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
      }
    }
  });

  const rows = open ? answers : answers.toSorted((a, b) => a.mark.label.localeCompare(b.mark.label));
  return (
    <>
      <p className="caption soft wide">{open ? "Standings" : "As the judge saw them"}</p>
      <ol ref={list} className="board" data-open={open} aria-label="Standings">
        {rows.map(({ model, mark }, index) => (
          <li key={modelKey(model)}>
            <span className="rank">{open ? index + 1 : mark.label}</span>
            <span className="name">{model.name}</span>
            <span className="meter">
              <i style={{ transform: `scaleX(${open ? mark.score / 5 : 0})` }} />
            </span>
            {open ? <Points score={mark.score} counting={opening} /> : <span className="points soft">–</span>}
          </li>
        ))}
      </ol>
    </>
  );
}

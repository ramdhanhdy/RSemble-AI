import { useEffect, useRef } from "react";

/** A soft light that trails the pointer. Decoration only: it is left out on touch screens and when motion is unwanted. */
export function Spotlight() {
  const light = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const target = { x: innerWidth / 2, y: 0 };
    const at = { ...target };
    let frame = 0;
    const follow = () => {
      // Closing a tenth of the gap each frame gives the light weight, so it trails instead of sticking to the pointer.
      at.x += (target.x - at.x) * 0.1;
      at.y += (target.y - at.y) * 0.1;
      if (light.current) light.current.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`;
      const settled = Math.abs(target.x - at.x) + Math.abs(target.y - at.y) < 0.5;
      frame = settled ? 0 : requestAnimationFrame(follow);
    };
    const moved = (event: PointerEvent) => {
      target.x = event.clientX;
      target.y = event.clientY;
      if (!frame) frame = requestAnimationFrame(follow);
    };
    addEventListener("pointermove", moved);
    return () => {
      removeEventListener("pointermove", moved);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <div ref={light} className="spot" aria-hidden="true" />;
}

"use client";

import { useEffect, useRef, useState } from "react";
import s from "./lens.module.css";
import { fit, useRatios } from "./fit";

// timings measured from the reference recording
const PERIOD = 2200; // ms between steps (must stay above 2000: 1700 move + 300 stagger)
const STAGGER = 100; // ms between one card starting and the next
const GAP = 7; // space between cards, as % of box width

// needs at least 5 slides, so the wrap-around happens off-screen
export default function LensCarousel({ slides }: { slides: string[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const n = slides.length;
  const cards = fit(useRatios(slides), n, i, GAP);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: number | undefined;
    const stop = () => {
      window.clearInterval(timer);
      timer = undefined;
    };
    // the timer only runs while this card is on screen
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) stop();
      else timer ??= window.setInterval(() => setI((v) => (v + 1) % n), PERIOD);
    });
    io.observe(box.current!);
    return () => {
      stop();
      io.disconnect();
    };
  }, [n]);

  return (
    <div ref={box} className={s.box} aria-hidden>
      {slides.map((bg, k) => {
        const { o, jump, style } = cards[k];
        return (
          <div
            key={bg}
            className={s.card}
            style={{
              ...style,
              background: bg,
              transform: "translate3d(var(--x), 0, 0)",
              // leftmost visible card leaves first, then each one to its right
              transitionDelay: `${Math.max(0, o + 2) * STAGGER}ms`,
              transitionProperty: jump ? "none" : "transform",
            }}
          />
        );
      })}
    </div>
  );
}
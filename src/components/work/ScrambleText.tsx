"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { ACCENT } from "./Projects";

/**
 * Reference-style text reveal.
 *
 * Every character starts invisible and "switches on" at a random moment inside `duration`.
 * The moment it appears it flashes in the accent colour, then eases back to the normal text colour.
 * Nothing is typed left → right, so the text resolves from random blanks into the final words.
 *
 * Driven by ONE requestAnimationFrame loop that writes straight to the DOM (no React updates per frame).
 */
const FLASH_MIN = 140; // ms the accent colour stays on a freshly revealed character
const FLASH_VAR = 220; // + up to this much random extra
const SETTLE = 380; // ms the accent → text colour fade takes

export default function ScrambleText({
  text,
  run,
  delay = 0,
  duration = 900,
  className,
  style,
}: {
  text: string;
  run: boolean;
  /** ms before the first character can appear */
  delay?: number;
  /** ms window in which all characters appear (random order) */
  duration?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const words = useMemo(() => text.split(" "), [text]);
  const els = useRef<(HTMLSpanElement | null)[]>([]);
  const total = useMemo(() => [...text].length, [text]);

  useEffect(() => {
    const spans = Array.from({ length: total }, (_, i) => els.current[i] ?? null);
    if (!run) {
      for (const el of spans) {
        if (!el) continue;
        el.style.transition = "opacity 240ms cubic-bezier(.4,0,.2,1)";
        el.style.opacity = "0";
        el.style.color = "";
      }
      return;
    }
    const t0 = performance.now();
    const items = spans.map((el, i) => {
      const on = delay + Math.pow(Math.random(), 0.9) * duration;
      return { el, i, on, off: on + FLASH_MIN + Math.random() * FLASH_VAR, state: 0 as 0 | 1 | 2 };
    });
    let raf = 0;
    const loop = () => {
      const t = performance.now() - t0;
      let pending = 0;
      for (const it of items) {
        if (!it?.el || it.state === 2) continue;
        pending++;
        if (it.state === 0 && t >= it.on) {
          it.el.style.transition = "none";
          it.el.style.opacity = "1";
          it.el.style.color = ACCENT;
          it.state = 1;
        } else if (it.state === 1 && t >= it.off) {
          it.el.style.transition = `color ${SETTLE}ms cubic-bezier(.4,0,.2,1)`;
          it.el.style.color = "";
          it.state = 2;
        }
      }
      if (pending) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [run, delay, duration, total, text]);

  let gi = 0;
  return (
    <span className={className} style={style}>
      <span className="sr-only">{text}</span>
      {words.map((w, wi) => (
        <React.Fragment key={wi}>
          <span aria-hidden style={{ display: "inline-block", whiteSpace: "nowrap" }}>
            {[...w].map((c, ci) => {
              const i = gi++;
              return (
                <span
                  key={ci}
                  ref={(el) => {
                    els.current[i] = el;
                  }}
                  style={{ opacity: 0 }}
                >
                  {c}
                </span>
              );
            })}
          </span>
          {wi < words.length - 1 && (gi++, " ")}
        </React.Fragment>
      ))}
    </span>
  );
}
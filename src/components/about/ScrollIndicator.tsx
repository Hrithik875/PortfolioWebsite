"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { T } from "@/lib/aboutContent";
import s from "./ScrollIndicator.module.css";

gsap.registerPlugin(ScrollTrigger);

/** Fixed left-hand "(n)" counter that tracks the whole page, 0 → 100.
 *  Three segments:
 *    1. top of page  → start of About : 0            → T.counter.from
 *    2. across the [data-counter] (About) section : T.counter.from → T.counter.to
 *    3. end of About → bottom of page : T.counter.to → 100
 *  Updated imperatively. Hidden on small screens, so no scroll work is done there. */
export function ScrollIndicator() {
  const counter = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = document.querySelector<HTMLElement>("[data-counter]");
    const mql = window.matchMedia("(min-width: 1024px)");
    let a = 0, b = 1, max = 1;
    let last = -1;
    let main: ScrollTrigger | null = null;

    const measure = () => {
      max = Math.max(ScrollTrigger.maxScroll(window), 1);
      if (!target) {
        a = 0;
        b = 0;
        return;
      }
      const top = target.getBoundingClientRect().top + window.scrollY; // page-y, not offsetTop
      a = top - window.innerHeight * 0.6;
      b = top + target.offsetHeight - window.innerHeight * 0.4;
      // keep the anchors ordered and inside the scrollable range
      a = gsap.utils.clamp(0, max, a);
      b = gsap.utils.clamp(a, max, b);
    };

    const compute = (y: number) => {
      const { from, to } = T.counter;
      let n: number;

      if (!target) {
        n = (y / max) * 100;                                   // no About section: plain 0 → 100
      } else if (y < a) {
        n = (from * Math.max(y, 0)) / (a || 1);                // hero
      } else if (y < b) {
        n = gsap.utils.mapRange(a, b, from, to, y);            // About section
      } else {
        n = gsap.utils.mapRange(b, max, to, 100, y);           // everything after About
      }
      return Math.round(gsap.utils.clamp(0, 100, n));
    };

    const start = () => {
      if (main) return;
      measure();
      ScrollTrigger.addEventListener("refresh", measure);
      main = ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: (self) => {
          const el = counter.current;
          if (!el) return;
          const shown = compute(self.scroll());
          if (shown === last) return;          // only touch the DOM when the number actually changes
          last = shown;
          el.textContent = `(${shown})`;
        },
      });
    };

    const stop = () => {
      main?.kill();
      main = null;
      ScrollTrigger.removeEventListener("refresh", measure);
    };

    const sync = () => (mql.matches ? start() : stop());
    sync();
    mql.addEventListener("change", sync);

    return () => {
      mql.removeEventListener("change", sync);
      stop();
    };
  }, []);

  return (
    <div ref={counter} className={s.counter} aria-hidden="true">
      (0)
    </div>
  );
}

export default ScrollIndicator;
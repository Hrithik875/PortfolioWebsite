import { RefObject, useEffect } from "react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { usePageTransition } from "@/components/PageTransition";

gsap.registerPlugin(SplitText);

export function useTextReveal(root: RefObject<HTMLElement | null>) {
  const { ready } = usePageTransition();

  useEffect(() => {
    if (!ready) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(root.current!.querySelectorAll<HTMLElement>("[data-split],[data-fade]"));
    const splits = new Map<Element, SplitText>();
    const shown = new Set<Element>();
    let io: IntersectionObserver | undefined;
    let cancelled = false;

    // wait for fonts, so line breaks are measured correctly
    document.fonts.ready.then(() => {
      if (cancelled) return;
      els.forEach((el) => {
        if (el.hasAttribute("data-split")) {
          splits.set(el, SplitText.create(el, {
            type: "lines",
            mask: "lines",
            linesClass: "ln",
            aria: "none",
            autoSplit: true, // re-split on resize
            onSplit: (self) => {
              if (!shown.has(el)) gsap.set(self.lines, { yPercent: 115, opacity: 0 });
            },
          }));
        } else gsap.set(el, { y: 32, opacity: 0 });
        el.style.visibility = "visible";
      });

      io = new IntersectionObserver((entries) => {
        let block = 0;
        entries.forEach(({ target, isIntersecting }) => {
          if (!isIntersecting) return;
          io!.unobserve(target);
          shown.add(target);
          const delay = Number((target as HTMLElement).dataset.delay ?? 0);
          const split = splits.get(target);
          if (split) {
            gsap.to(split.lines, { yPercent: 0, opacity: 1, duration: 0.9, ease: "power3.out", stagger: 0.08, delay });
          } else {
            gsap.to(target, { y: 0, opacity: 1, duration: 1, ease: "power3.out", delay: delay + 0.2 + block++ * 0.1 });
          }
        });
      });
      els.forEach((el) => io!.observe(el));
    });

    return () => {
      cancelled = true;
      io?.disconnect();
      splits.forEach((s) => { gsap.killTweensOf(s.lines); s.revert(); });
      els.forEach((el) => { gsap.killTweensOf(el); gsap.set(el, { clearProps: "transform,opacity,visibility" }); });
    };
  }, [root, ready]);
}
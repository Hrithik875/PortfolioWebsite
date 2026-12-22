"use client";
import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { about, T } from "@/lib/aboutContent";
import { buildWords, groupByLine } from "@/lib/splitWords";
import RollText from "@/components/RollText";
import { usePageTransition } from "@/components/PageTransition";
import HalftoneReveal, { type HalftoneRevealHandle } from "@/components/HalftoneReveal/HalftoneReveal";
import s from "./About.module.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const USE_HERO_3D = process.env.NEXT_PUBLIC_HERO_3D === "true";

// Mobile browsers resize the viewport (height only) every time the URL bar hides/shows while
// scrolling. Without this, every one of those resizes triggers a full refresh that recomputes all
// start/end/y values mid-scroll → the portrait "jumps up and down". Ignore height-only resizes.
ScrollTrigger.config({ ignoreMobileResize: true });

const blur = (px: number) => `blur(${px}px)`;
// how far the About background overlaps the hero when it has finished sliding up
const OVERLAP_VH = Math.max(0, T.coverSpeed * 100 - T.featherVh);

/* ── helpers ─────────────────────────────────────────────────────────────── */

const isCoarse = () => window.matchMedia("(pointer: coarse)").matches;

// window.innerHeight changes on touch devices while the URL bar animates. Everything we compute
// from "vh" must not change mid-scroll, so on touch devices we lock it to the largest value seen
// for the current width (= the CSS `vh` unit, i.e. the bar-hidden viewport).
let lockW = 0;
let lockH = 0;
const stableVh = () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (!isCoarse()) return h;
  if (!lockH || w !== lockW) { lockW = w; lockH = h; }
  else if (h > lockH) lockH = h;
  return lockH;
};

const clamp01 = gsap.utils.clamp(0, 1);

// Portrait exit (desktop, Hero3D): the dots dissolve (HalftoneReveal exitDuration) while the card fades
// out right behind them, so there is never a blank card left on screen after the dots are gone.
const PORTRAIT_DOTS_EXIT_S = 1.1;   // full dot dissolve (scaled down by how far the intro had got)
const PORTRAIT_EXIT_S = 0.9;        // card fade
const PORTRAIT_EXIT_DELAY_S = 0.15; // lets the dots start dissolving first
// Scrolling back UP into the hero: the card's opacity is also capped by scroll position, so it reaches zero
// exactly where the hero starts fading in (Hero3D: p = 0.93, about 0.25 viewport heights above About's top),
// however fast the user scrolls. The timed fade above can only make it go away sooner, never later.
const PORTRAIT_HARD_HIDE_VH = 0.25;

// data-reveal = before | active | done. CSS only promotes layers (will-change) while "active" and
// removes the filter entirely once "done", so dozens of words don't each keep a GPU layer forever.
const setReveal = (el: HTMLElement, p: number) => {
  const st = p <= 0 ? "before" : p >= 1 ? "done" : "active";
  if (el.dataset.reveal !== st) el.dataset.reveal = st;
};

export function About() {
  const root = useRef<HTMLElement>(null);
  const bg = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const halftoneRef = useRef<HalftoneRevealHandle>(null);
  const headline = useRef<HTMLHeadingElement>(null);
  const textBlock = useRef<HTMLDivElement>(null);
  const paraRef = useRef<HTMLParagraphElement>(null);
  const [playHalftone, setPlayHalftone] = useState(false);
  const { ready } = usePageTransition();

  const currentTheme = useSyncExternalStore(
    (onStoreChange) => {
      if (typeof document === "undefined") return () => {};
      const observer = new MutationObserver(onStoreChange);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
      return () => observer.disconnect();
    },
    () => (typeof document !== "undefined" ? document.documentElement.getAttribute("data-theme") || "dark" : "dark"),
    () => "dark"
  );
  const paperColor = currentTheme === "light" ? "#f4f4f4" : "#0a0a0a";

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // desktop Hero3D plays it from the scroll trigger instead
          if (!(USE_HERO_3D && window.matchMedia("(min-width: 1024px)").matches)) setPlayHalftone(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const words = useMemo(() => buildWords(about.headline), []);
  const plainHeadline = about.headline.map((p) => p.text).join("");

  useGSAP(
    () => {
      if (!ready) return;
      // Reduced motion: CSS shows the static, fully revealed layout.
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const rootEl = root.current!, bgEl = bg.current!, wrapEl = wrap.current!;
      const head = headline.current!, block = textBlock.current!, paraEl = paraRef.current!;

      const coarse = isCoarse();
      // On touch devices scroll is native and runs on its own thread; any extra scrub smoothing
      // makes the motion lag behind the finger and then "catch up" (the up/down wobble).
      // scrub:true locks the animation 1:1 to the scroll position.
      const scrubT = coarse ? true : T.scrub;
      const scrubI = coarse ? true : T.imageScrub;
      // On touch, blur is also applied in a few discrete steps (far fewer repaints).
      const stepEase = coarse ? "steps(6)" : "none";

      const vh = stableVh;
      const featherPx = () => (T.featherVh / 100) * vh();
      // page-y of the About section's top edge (= hero height). The root itself is never transformed.
      const rootTop = () => rootEl.getBoundingClientRect().top + window.scrollY;

      // 1 ─ BACKGROUND COVER.
      //     With the legacy 100svh hero, About starts one feather-height below the viewport and slides
      //     up over the hero. With Hero3D (margin-bottom: -100svh, fades out to reveal About underneath),
      //     About is already in place at y = 0.
      if (!USE_HERO_3D) {
        gsap.fromTo(
          bgEl,
          { y: () => featherPx() },
          {
            y: () => featherPx() - T.coverSpeed * rootTop(),
            ease: "none",
            force3D: true,   // stay on a GPU layer for the whole tween (no 3D→2D switch / re-raster at the end)
            scrollTrigger: { start: 0, end: () => rootTop(), scrub: true, invalidateOnRefresh: true },
          }
        );
      } else {
        gsap.set(bgEl, { y: 0 });
      }

      // Portrait veil: opacity of the halftone card over the page background.
      const revealImage = (easeName: string, st: ScrollTrigger.Vars) => {
        const ease = gsap.parseEase(easeName);
        const rv = { p: 0 };
        const apply = () => {
          const v = T.imageVeilFrom * (1 - ease(rv.p));
          wrapEl.style.opacity = USE_HERO_3D
            ? (gsap.parseEase("sine.inOut")(clamp01(rv.p / 0.6)) * (1 - v)).toFixed(3)
            : (1 - v).toFixed(3);
        };
        apply();
        gsap.to(rv, { p: 1, ease: "none", onUpdate: apply, scrollTrigger: st });
        return () => {
          wrapEl.style.opacity = "";
        };
      };

      const mm = gsap.matchMedia();

      mm.add("(min-width: 1024px)", () => {
        // 2 ─ PORTRAIT TRAVEL. One source of motion: a scrubbed tween on a fixed layer.
        //     Speed profile (px of portrait travel per px of scroll):
        //       0 → entry     : (1 + coverSpeed)×  rides in together with the About cover
        //       entry → +settle: eases down (smoothstep) to T.imageSpeed
        //       after         : constant T.imageSpeed  (text moves at 1×, so the portrait is always slower)
        const endScroll = () => rootTop() + rootEl.offsetHeight - (USE_HERO_3D ? 0 : (T.nextOverlapVh / 100) * vh());
        const measure = () => {
          const V = vh();
          if (USE_HERO_3D) {
            // one constant, slower-than-text speed; the next section slides over it at the end
            const S = rootEl.offsetHeight;
            return { y0: 0.08 * V, S, Y: 0.2 * S, dist: (d: number) => 0.2 * d };
          }
          const v0 = 1 + T.coverSpeed;
          const s1 = (T.imageEntryVh / 100) * V;
          const dl = Math.max(1, (T.imageSettleVh / 100) * V);
          const y0 = V + featherPx();
          const S = Math.max(endScroll(), s1 + dl + 1);

          // The portrait travels completely off the top of the viewport by the time About ends.
          const imgH = wrapEl.offsetHeight || (T.imageHeightVh / 100) * V;
          const targetY = y0 + imgH + 40;

          const entryDist = v0 * s1 + (dl * v0) / 2;
          const remainingScroll = dl / 2 + (S - s1 - dl);
          const v1 = remainingScroll > 0
            ? Math.max(0.35, (targetY - entryDist) / remainingScroll)
            : T.imageSpeed;

          const dist = (s: number) => {
            if (s <= s1) return v0 * s;
            if (s <= s1 + dl) {
              const x = (s - s1) / dl;                         // ∫ smoothstep = x³ − x⁴/2
              return v0 * s1 + dl * (v0 * x - (v0 - v1) * (x ** 3 - (x ** 4) / 2));
            }
            return v0 * s1 + (dl * (v0 + v1)) / 2 + v1 * (s - s1 - dl);
          };

          const Y = dist(S);
          return { y0, S, Y, dist };
        };
        let geo = measure();
        const onRefreshInit = () => { geo = measure(); };
        ScrollTrigger.addEventListener("refreshInit", onRefreshInit);
        const travelEase = (u: number) => geo.dist(u * geo.S) / geo.Y;
        const railEl = rail.current!;
        const syncRail = (self: ScrollTrigger) => { if (!USE_HERO_3D) railEl.style.visibility = self.progress >= 1 ? "hidden" : "visible"; };
        gsap.fromTo(
          wrapEl,
          { y: () => geo.y0 },
          {
            y: () => geo.y0 - geo.Y,
            ease: travelEase,
            force3D: true,
            scrollTrigger: {
              start: USE_HERO_3D ? () => rootTop() : 0,
              end: () => (USE_HERO_3D ? rootTop() + geo.S : geo.S),
              scrub: scrubI,
              invalidateOnRefresh: true,
              onUpdate: syncRail, onRefresh: syncRail,
            },
          }
        );

        // 3 ─ PORTRAIT ENTRY / EXIT
        let undoReveal: () => void;
        if (USE_HERO_3D) {
          // the halftone's own intro plays on entry, and in reverse on exit
          let shown = false;
          let capUp = 1;   // scroll-driven ceiling for the card's opacity while it exits upwards (into the hero)
          let capDown = 1; // same, while it exits downwards (into the next section)
          let exitTween: gsap.core.Tween | null = null;
          const applyCap = () => {
            if (shown) return;
            const cap = Math.min(capUp, capDown);
            if ((parseFloat(wrapEl.style.opacity) || 0) > cap) wrapEl.style.opacity = String(cap);
          };
          const hideCard = () => {
            exitTween?.kill();
            exitTween = null;
            shown = false;
            gsap.set(wrapEl, { autoAlpha: 0 });
          };
          const sync = (self: ScrollTrigger) => {
            const halftone = halftoneRef.current;
            if (self.isActive) {
              // re-entering (even mid-exit): cancel the fade and bring the card straight back
              exitTween?.kill();
              exitTween = null;
              shown = true;
              capUp = 1;
              capDown = 1;
              gsap.set(wrapEl, { autoAlpha: 1 });
              halftone?.playIn();
            } else if (shown) {
              if (!halftone) {
                hideCard();
                return;
              }
              // the dots play out while the whole card fades on its own timeline; the card is only
              // hidden once that fade has finished, so it can't be cut off by the dots ending early
              shown = false;
              halftone.playOut(() => {});
              exitTween?.kill();
              exitTween = gsap.to(wrapEl, {
                autoAlpha: 0,
                duration: PORTRAIT_EXIT_S,
                delay: PORTRAIT_EXIT_DELAY_S,
                ease: "sine.inOut",
                overwrite: "auto", // not `true`: that also kills the scrubbed travel tween on wrapEl
                onUpdate: applyCap,
                onComplete: () => { exitTween = null; },
              });
            }
          };
          hideCard();
          // Backstop: scrolled back up into the hero far enough that the lens is about to fill the view.
          // Whatever the exit animation is still doing, snap the portrait away so it can't linger over it.
          const capEase = gsap.parseEase("sine.inOut");
          const hardHide = ScrollTrigger.create({
            start: () => rootTop() - PORTRAIT_HARD_HIDE_VH * vh(),
            end: () => rootTop() + 0.02 * vh(),
            onUpdate: (self) => {
              capUp = capEase(self.progress);
              applyCap();
            },
            onLeaveBack: () => {
              halftoneRef.current?.hideNow();
              hideCard();
            },
          });
          const portrait = ScrollTrigger.create({
            start: () => rootTop() + 0.02 * vh(),   // same point the old fade-in started
            endTrigger: block,
            end: "bottom 45%",                      // same point the old fade-out started
            onToggle: sync,
            onRefresh: sync,
          });
          // Backstop, downwards: the next section (the avatar) arrives when About's bottom reaches the bottom of
          // the viewport. The card fades with scroll from where its own exit starts to that point, and is cut
          // the moment it is passed, so a fast scroll can't carry it over the next section.
          const hardHideDown = ScrollTrigger.create({
            start: () => portrait.end,
            end: () => Math.max(portrait.end + 0.15 * vh(), rootTop() + rootEl.offsetHeight - vh()),
            onUpdate: (self) => {
              capDown = capEase(1 - self.progress);
              applyCap();
            },
            onLeave: () => {
              halftoneRef.current?.hideNow();
              hideCard();
            },
          });
          // the halftone canvas is ready one frame later (matters when the page loads mid-section)
          const firstSync = requestAnimationFrame(() => sync(portrait));
          undoReveal = () => {
            cancelAnimationFrame(firstSync);
            exitTween?.kill();
            portrait.kill();
            hardHide.kill();
            hardHideDown.kill();
            gsap.set(wrapEl, { clearProps: "opacity,visibility" });
          };
        } else {
          undoReveal = revealImage("power3.in", {
            start: 0,
            end: () => 1.2 * vh(),
            scrub: scrubT,
            invalidateOnRefresh: true,
          });
        }

        return () => {
          ScrollTrigger.removeEventListener("refreshInit", onRefreshInit);
          railEl.style.visibility = "";
          undoReveal();
        };
      });

      // 4 ─ HEADLINE: per-line reveal.
      //     Desktop: per-line blur + opacity, starts later (top 60%) so line 1 becomes fully clear close to
      //     the middle of the viewport.
      //     Mobile: per-line OPACITY ONLY (no blur, no movement), staggered line by line, scrubbed to scroll.
      const isMobile = () => window.innerWidth <= 1023;
      const wordEls = gsap.utils.toArray<HTMLElement>(head.querySelectorAll("[data-word]"));
      let headTl: gsap.core.Timeline | null = null;
      let blockTl: gsap.core.Timeline | null = null;

      const buildHeadline = () => {
        headTl?.scrollTrigger?.kill(true);
        headTl?.kill();
        const mobile = isMobile();
        const tl = gsap.timeline({
          scrollTrigger: USE_HERO_3D
            ? {
                // mobile: the hero now hands over earlier (see Hero3D), so the headline starts earlier too
                start: () => rootTop() - (mobile ? 0.40 : 0.18) * vh(),
                end: () => rootTop() + (mobile ? -0.10 : 0.12) * vh(),
                scrub: scrubT,
                invalidateOnRefresh: true,
              }
            : {
                trigger: head,
                start: mobile ? "top 85%" : "top 60%",
                end: mobile ? "top 30%" : "top 18%",
                scrub: scrubT,
                invalidateOnRefresh: true,
              },
        });
        groupByLine(wordEls).forEach((line, i) => {
          const at = i * T.lineStagger;
          // opacity and blur are separate tweens so blur can be stepped on touch devices
          tl.fromTo(line, { opacity: 0 }, { opacity: 1, ease: "none", duration: 1 }, at);
          if (!mobile) {
            tl.fromTo(line, { filter: blur(T.textBlur) }, { filter: blur(0), ease: stepEase, duration: 1 }, at);
          }
        });
        tl.eventCallback("onUpdate", () => setReveal(head, tl.progress()));
        setReveal(head, 0);
        headTl = tl;
      };

      // 5 ─ PARAGRAPH (+ INFO on desktop)
      //     Mobile: only the paragraph fades in (opacity only, no blur), after the last headline line is clear.
      //     Desktop: paragraph + INFO as one block, blur + opacity, independent trigger in page flow.
      let mobileSeq: gsap.core.Timeline | null = null;
      const buildParagraph = () => {
        mobileSeq?.revert();                          // only ever exists on small screens
        mobileSeq = null;
        blockTl?.scrollTrigger?.kill(true);
        blockTl?.kill();
        blockTl = null;
        const mobile = isMobile();
        if (mobile) {
          // paragraph, then INFO, then portrait: starts where the headline ends, no overlaps
          const from = () =>
            USE_HERO_3D ? rootTop() - 0.10 * vh() : headTl?.scrollTrigger?.end ?? rootTop();
          gsap.set(block, { clearProps: "opacity,filter" });
          gsap.set(paraEl, { clearProps: "filter" });
          const tl = gsap.timeline({
            scrollTrigger: { start: from, end: () => from() + 0.5 * vh(), scrub: scrubT, invalidateOnRefresh: true },
          });
          tl.fromTo(paraEl, { opacity: 0 }, { opacity: 1, ease: "none", duration: 1 }, 0)
            .fromTo(block.querySelector("a"), { opacity: 0 }, { opacity: 1, ease: "none", duration: 0.5 }, 1)
            .fromTo(wrapEl, { opacity: 0 }, { opacity: 1, ease: "none", duration: 1.2 }, 1.6);
          mobileSeq = tl;
          return;
        }
        const st: ScrollTrigger.Vars = USE_HERO_3D
          ? {
              start: () => rootTop() + 0.05 * vh(),
              end: () => rootTop() + 0.35 * vh(),
              scrub: scrubT,
              invalidateOnRefresh: true,
            }
          : { trigger: block, start: "top 92%", end: "top 62%", scrub: scrubT };
        // clear whatever a previous build (other breakpoint) left behind on either target
        gsap.set([block, paraEl], { clearProps: "opacity,filter" });
        delete block.dataset.reveal;
        delete paraEl.dataset.reveal;
        const target = block;
        const tl = gsap.timeline({ scrollTrigger: st });
        tl.fromTo(target, { opacity: 0 }, { opacity: 1, ease: "none", duration: 1 }, 0);
        tl.fromTo(target, { filter: blur(T.paraBlur) }, { filter: blur(0), ease: stepEase, duration: 1 }, 0);
        tl.eventCallback("onUpdate", () => setReveal(target, tl.progress()));
        setReveal(target, 0);
        blockTl = tl;
      };

      const buildAll = () => {
        buildHeadline();
        buildParagraph();
      };
      buildAll();
      ScrollTrigger.refresh();

      let alive = true;
      document.fonts?.ready.then(() => {
        if (!alive) return;
        buildAll();
      ScrollTrigger.refresh();
        ScrollTrigger.refresh();
      });
      let lastW = head.offsetWidth;
      const ro = new ResizeObserver(() => {
        if (Math.abs(head.offsetWidth - lastW) > 1) {
          lastW = head.offsetWidth;
          buildAll();
      ScrollTrigger.refresh();
          ScrollTrigger.refresh();
        }
      });
      ro.observe(head);

      return () => {
        alive = false;
        ro.disconnect();
        mm.revert();
        headTl?.scrollTrigger?.kill(true);
        headTl?.kill();
        blockTl?.scrollTrigger?.kill(true);
        blockTl?.kill();
        mobileSeq?.revert();
        delete head.dataset.reveal;
        delete block.dataset.reveal;
        delete paraEl.dataset.reveal;
      };
    },
    { scope: root, dependencies: [ready] }
  );

  const cssVars = {
    "--feather": `${T.featherVh}vh`,
    "--overlap": `${OVERLAP_VH}vh`,
    "--img-h": `${T.imageHeightVh}vh`,
    "--veil-from": T.imageVeilFrom,
  } as CSSProperties;

  return (
    <section ref={root} id="about" data-counter className={s.root} data-hero3d={USE_HERO_3D || undefined} style={cssVars}>
      {/* background + blurred feather that slides over the hero */}
      <div ref={bg} className={s.bg} aria-hidden="true">
        {!USE_HERO_3D && (
          <div className={s.feather}>
            <div className={`${s.featherBlur} ${s.fb1}`} />
            <div className={`${s.featherBlur} ${s.fb2}`} />
            <div className={`${s.featherBlur} ${s.fb3}`} />
            <div className={s.featherTint} />
          </div>
        )}
      </div>

      <div className={s.content}>
        <h2 ref={headline} className={s.headline} aria-label={plainHeadline}>
          {words.map((w, i) => (
            <Fragment key={i}>
              <span data-word aria-hidden="true" className={s.word}>
                {w.parts.map((p, j) =>
                  p.italic ? <em key={j} className={s.serif}>{p.text}</em> : <Fragment key={j}>{p.text}</Fragment>
                )}
              </span>
              {w.breakAfter ? <br className={s.break} /> : null}
              {w.spaceAfter ? " " : null}
            </Fragment>
          ))}
        </h2>

        <div ref={textBlock} className={s.textBlock}>
          <p ref={paraRef} className={s.paragraph}>{about.paragraph}</p>
          <Link href={about.info.href} className={s.info}><RollText>{about.info.label}</RollText></Link>
        </div>
      </div>

      {/* halftone reveal (replaces static portrait, without text overlay) */}
      <div ref={rail} className={s.imageFixed}>
        <div ref={wrap} className={s.imageWrap}>
          <div className={s.halftoneCard}>
            <HalftoneReveal
              ref={halftoneRef}
              src="/images/hero-halftone.png"
              mode="mono"
              shape="dot"
              cellSize={3}
              angle={45}
              inkColor="#ef4444"
              paperColor={paperColor}
              revealRadius={160}
              playIntro={playHalftone}
              introDuration={2.2}
              exitDuration={PORTRAIT_DOTS_EXIT_S}
              style={{ width: "100%", height: "100%" }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export default About;
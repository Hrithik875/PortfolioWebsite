"use client";
import { Fragment, useMemo, useRef, type CSSProperties } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { about, T } from "@/lib/aboutContent";
import { buildWords, groupByLine } from "@/lib/splitWords";
import RollText from "@/components/RollText";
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

// Portrait blur is NOT animated as a filter any more (that re-rasterises a huge layer on every
// scroll frame). It is a cross-fade between the sharp image and two pre-blurred copies, so each
// frame only changes opacity, which the compositor handles on the GPU.
// MID is how blurry the middle copy is relative to the heaviest one.
const MID = 0.4;
const clamp01 = gsap.utils.clamp(0, 1);

const lastOpacity = new WeakMap<HTMLElement, number>();
const setLayer = (el: HTMLElement, o: number) => {
  const v = o < 0.004 ? 0 : o > 0.996 ? 1 : +o.toFixed(3);
  if (lastOpacity.get(el) === v) return;           // skip redundant style writes
  lastOpacity.set(el, v);
  el.style.opacity = String(v);
  el.style.visibility = v === 0 ? "hidden" : "visible";   // fully faded layers aren't drawn at all
};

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
  const sharpRef = useRef<HTMLDivElement>(null);
  const midRef = useRef<HTMLDivElement>(null);
  const heavyRef = useRef<HTMLDivElement>(null);
  const headline = useRef<HTMLHeadingElement>(null);
  const textBlock = useRef<HTMLDivElement>(null);
  const paraRef = useRef<HTMLParagraphElement>(null);

  const words = useMemo(() => buildWords(about.headline), []);
  const plainHeadline = about.headline.map((p) => p.text).join("");

  useGSAP(
    () => {
      // Reduced motion: CSS shows the static, fully revealed layout.
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const rootEl = root.current!, bgEl = bg.current!, wrapEl = wrap.current!;
      const sharpEl = sharpRef.current!, midEl = midRef.current!, heavyEl = heavyRef.current!;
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

      // Portrait reveal: sharp → (mid blur) → (heavy blur) cross-fade + page-colour fade.
      //   b = blur level 1 → 0 (eased), v = veil 0.65 → 0 (linear)
      //
      // IMPORTANT: a blurred layer has soft, semi-transparent edges. If the layer below it is still
      // visible, ITS crisp edge shows through the soft fringe. So each lower layer must fade out
      // completely once the layer above it is (almost) fully in. `handOff` keeps a layer at full
      // opacity until the layer above reaches 80 %, then fades it to 0 over the last 20 %.
      const handOff = (above: number) => (above < 0.8 ? 1 : clamp01((1 - above) / 0.2));
      const paintImage = (b: number, v: number) => {
        const h = clamp01((b - MID) / (1 - MID));      // heavy copy coverage (0 → 1)
        const m = clamp01(b / MID);                    // mid copy coverage over the sharp one (0 → 1)
        setLayer(heavyEl, h);
        setLayer(midEl, b >= MID ? handOff(h) : m);
        setLayer(sharpEl, b >= MID ? 0 : handOff(m));
        // the page-colour "veil" is now just the opacity of the portrait over the page background
        wrapEl.style.opacity = (1 - v).toFixed(3);
      };
      const revealImage = (easeName: string, st: ScrollTrigger.Vars, heavyPx: number) => {
        const ease = gsap.parseEase(easeName);
        wrapEl.style.setProperty("--blur-heavy", `${heavyPx.toFixed(1)}px`);
        wrapEl.style.setProperty("--blur-mid", `${(heavyPx * MID).toFixed(1)}px`);
        const rv = { p: 0 };
        const apply = () => {
          paintImage(1 - ease(rv.p), T.imageVeilFrom * (1 - rv.p));
          // Hero3D: the portrait starts fully invisible, so the text is seen first
          if (USE_HERO_3D) wrapEl.style.opacity = (gsap.parseEase("sine.inOut")(clamp01(rv.p / 0.6)) * (1 - T.imageVeilFrom * (1 - rv.p))).toFixed(3);
        };
        apply();
        gsap.to(rv, { p: 1, ease: "none", onUpdate: apply, scrollTrigger: st });
        return () => {
          wrapEl.style.removeProperty("--blur-heavy");
          wrapEl.style.removeProperty("--blur-mid");
          wrapEl.style.opacity = "";
          [heavyEl, midEl, sharpEl].forEach((el) => {
            lastOpacity.delete(el);
            el.style.opacity = "";
            el.style.visibility = "";
          });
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

        // Hero3D: fade the portrait out before the next section reaches it
        if (USE_HERO_3D) {
          const nextTop = () => {
            const next = rootEl.nextElementSibling;
            return next
              ? next.getBoundingClientRect().top + window.scrollY
              : rootTop() + rootEl.offsetHeight - (T.nextOverlapVh / 100) * vh();
          };
          gsap.fromTo(railEl, { autoAlpha: 1 }, {
            autoAlpha: 0, ease: "none", immediateRender: false,
            scrollTrigger: {
              start: () => nextTop() - 1.3 * vh(),
              end: () => nextTop() - 0.75 * vh(),
              scrub: scrubT, invalidateOnRefresh: true,
            },
          });
        }

        // 3 ─ PORTRAIT REVEAL (blur clears late: power3.in)
        const blurMax = gsap.utils.clamp(18, 64, (T.imageBlur * window.innerWidth) / 1920);
        const undoReveal = revealImage(
          USE_HERO_3D ? "power1.out" : "power3.in",
          {
            start: () => (USE_HERO_3D ? rootTop() + 0.12 * vh() : 0.05 * vh()),
            end: () => (USE_HERO_3D ? rootTop() + 0.55 * vh() : 1.75 * vh()),
            scrub: scrubT,
            invalidateOnRefresh: true,
          },
          blurMax
        );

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
                start: () => rootTop() - 0.18 * vh(),
                end: () => rootTop() + 0.12 * vh(),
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
      const buildParagraph = () => {
        blockTl?.scrollTrigger?.kill(true);
        blockTl?.kill();
        const mobile = isMobile();
        const st: ScrollTrigger.Vars = USE_HERO_3D
          ? {
              start: () => rootTop() + 0.05 * vh(),
              end: () => rootTop() + 0.35 * vh(),
              scrub: scrubT,
              invalidateOnRefresh: true,
            }
          : mobile
            ? {
                start: () => (headTl?.scrollTrigger ? headTl.scrollTrigger.end - 5 : "top 60%"),
                end: () => (headTl?.scrollTrigger ? headTl.scrollTrigger.end + 0.25 * vh() : "top 30%"),
                scrub: scrubT,
                invalidateOnRefresh: true,
              }
            : { trigger: block, start: "top 92%", end: "top 62%", scrub: scrubT };
        // clear whatever a previous build (other breakpoint) left behind on either target
        gsap.set([block, paraEl], { clearProps: "opacity,filter" });
        delete block.dataset.reveal;
        delete paraEl.dataset.reveal;
        const target = mobile ? paraEl : block;
        const tl = gsap.timeline({ scrollTrigger: st });
        tl.fromTo(target, { opacity: 0 }, { opacity: 1, ease: "none", duration: 1 }, 0);
        if (!mobile) {
          tl.fromTo(target, { filter: blur(T.paraBlur) }, { filter: blur(0), ease: stepEase, duration: 1 }, 0);
        }
        tl.eventCallback("onUpdate", () => setReveal(target, tl.progress()));
        setReveal(target, 0);
        blockTl = tl;
      };

      // 6 ─ PORTRAIT (mobile only): no parallax, no blur. It sits in the normal page flow and simply
      //     fades in AFTER the paragraph has finished revealing (and never before it scrolls into view).
      //     It is a short time-based fade that is merely *triggered* by scroll, so nothing is recalculated
      //     per scroll frame and the fade can't stutter along with the scroll. Scrolling back up reverses it.
      let imgTw: gsap.core.Tween | null = null;
      const buildImage = () => {
        imgTw?.scrollTrigger?.kill();
        imgTw?.kill();
        imgTw = null;
        if (!isMobile()) return;                      // desktop owns the portrait wrapper
        const stage = rail.current!;                  // in-flow container, never transformed -> stable trigger
        imgTw = gsap.fromTo(
          wrapEl,
          { opacity: 0 },
          {
            opacity: 1, duration: 0.7, ease: "power1.out",
            scrollTrigger: {
              trigger: stage,
              start: () => {
                const stageTop = stage.getBoundingClientRect().top + window.scrollY;
                const afterText = blockTl?.scrollTrigger ? blockTl.scrollTrigger.end : 0;
                return Math.max(afterText, stageTop - 0.95 * vh());
              },
              toggleActions: "play none none reverse",
              invalidateOnRefresh: true,
            },
          }
        );
      };

      const buildAll = () => {
        buildHeadline();
        buildParagraph();
        buildImage();
      };
      buildAll();

      let alive = true;
      document.fonts?.ready.then(() => {
        if (!alive) return;
        buildAll();
        ScrollTrigger.refresh();
      });
      let lastW = head.offsetWidth;
      const ro = new ResizeObserver(() => {
        if (Math.abs(head.offsetWidth - lastW) > 1) {
          lastW = head.offsetWidth;
          buildAll();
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
        imgTw?.scrollTrigger?.kill();
        imgTw?.kill();
        delete head.dataset.reveal;
        delete block.dataset.reveal;
        delete paraEl.dataset.reveal;
      };
    },
    { scope: root }
  );

  const cssVars = {
    "--feather": `${T.featherVh}vh`,
    "--overlap": `${OVERLAP_VH}vh`,
    "--img-h": `${T.imageHeightVh}vh`,
    "--veil-from": T.imageVeilFrom,
  } as CSSProperties;

  return (
    <section ref={root} id="about" data-counter className={s.root} style={USE_HERO_3D ? { ...cssVars, clipPath: "inset(0)" } : cssVars}>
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
          <a href={about.info.href} className={s.info}><RollText>{about.info.label}</RollText></a>
        </div>
      </div>

      {/* portrait: sharp image + two pre-blurred copies that are cross-faded (opacity only) */}
      <div ref={rail} className={s.imageFixed}>
        <div ref={wrap} className={s.imageWrap}>
          <div ref={sharpRef} className={`${s.imageClip} ${s.imageSharp}`}>
            <Image src={about.image.src} alt={about.image.alt} fill priority
                   sizes="(max-width: 1023px) 90vw, 51vw" className={s.image} />
          </div>
          <div ref={midRef} className={`${s.imageClip} ${s.blurMid}`} aria-hidden="true">
            {/* blurred copies don't need full resolution: small, low-quality file = less decode + GPU memory */}
            <Image src={about.image.src} alt="" fill loading="eager" quality={40}
                   sizes="(max-width: 1023px) 40vw, 24vw" className={s.image} />
          </div>
          <div ref={heavyRef} className={`${s.imageClip} ${s.blurHeavy}`} aria-hidden="true">
            <Image src={about.image.src} alt="" fill loading="eager" quality={40}
                   sizes="(max-width: 1023px) 40vw, 24vw" className={s.image} />
          </div>
        </div>
      </div>
    </section>
  );
}

export default About;
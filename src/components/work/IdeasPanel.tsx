"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePageTransition } from "@/components/PageTransition";
import { createPortal } from "react-dom";
import { detectDark, findLeftPanel, snapRect } from "./workLeftPanel";

/**
 * IdeasPanel — DESKTOP ONLY. Replaces the clock panel next to the Work panel with a red panel:
 *
 *      ┌────────────────────┐  #bf2b18
 *      │                    │
 *      │ IDEAS              │
 *      ├────────────────────┤  #b4140b  (the darker band)
 *      │          I’VE      │
 *      │       BROUGHT      │
 *      │            TO      │
 *      ├────────────────────┤  #bf2b18
 *      │                    │
 *      │              LIFE  │
 *      │                    │
 *      └────────────────────┘
 *
 *  • Sits in the left grid cell of the Work page (the element with class `work-left`, see page.tsx): same left / width /
 *    corner radius, and the work panel's top / height. The project info panel (z-44) fades in over it and back out
 *    again. Both panels take their rectangle from the SAME helper (workLeftPanel.ts) and snap it to whole device pixels,
 *    so they are always exactly the same size – and while the info panel is fully opaque this panel is hidden
 *    completely, so not even an anti-aliased edge of it can show around the info panel.
 *  • Every size comes from the measurements of the reference picture, scaled with the panel width:
 *      – the font size is solved so that "IDEAS" spans the panel exactly like in the picture (ink to ink),
 *      – "I’VE BROUGHT TO" is 0.466 × that size, "LIFE" is the same size as "IDEAS",
 *      – baselines / band edges are at the same fractions of the panel as in the picture.
 *    The font's own metrics (cap height, ascent, descent) are measured, so the lines land on the right baseline
 *    whatever the font's line-height is.
 *  • Colours follow the theme: black text on the light theme, white text on the dark theme (the reds stay the same, like
 *    in the picture). The theme is read the same way the project info panel reads it (workLeftPanel.ts).
 *  • Every line rises out of a mask from its baseline, one after the other, on a long expo-out curve.
 */

/* ── things you may want to change ── */
const FONT = 'var(--font-nohemi, "Nohemi", "Helvetica Neue", Arial, sans-serif)'; // ← your Nohemi CSS variable / family
const WEIGHT = 800; // Nohemi ExtraBold – the heavy look of the reference
const RED = "#bf2b18";
const RED_DARK = "#b4140b";
const TEXT_LIGHT_THEME = "#000";
const TEXT_DARK_THEME = "#fff";
const EASE = "cubic-bezier(.16,1,.3,1)"; // expo-out: fast start, very long soft landing
const RISE_MS = 1600;
const START_MS = 280; // first line starts a beat after the panel appears
const STAGGER_MS = 120; // between lines
const BIG_LS = -0.02; // letter-spacing (em) of IDEAS / LIFE
const MID_LS = -0.015; // letter-spacing (em) of I’VE BROUGHT TO

/* ── the reference picture, measured (px, panel 552 × 749) ── */
const REF_W = 552;
const IDEAS_INK_LEFT = 34; // ink of "IDEAS" starts here …
const IDEAS_INK_W = 479; // … and is this wide (so it spans the panel)
const MID_RATIO = 55 / 118; // cap height of "I’VE BROUGHT TO" ÷ cap height of "IDEAS" / "LIFE"
const BAND2_H = 269; // the darker band
const BAND1_SHARE = 234 / (234 + 245); // part of the remaining height that sits above the dark band
const IDEAS_BASE_GAP = 39.5; // IDEAS baseline → bottom of the top band
const MID_BASE_0 = 87; // first mid baseline below the top of the dark band
const MID_PITCH = 74.6; // distance between the mid baselines
const LIFE_BASE = 161; // LIFE baseline below the top of the bottom band
const PAD_RIGHT = 35; // right edge of the right-aligned lines

type Rect = { l: number; t: number; w: number; h: number; r: string };
type Metrics = { cap: number; asc: number; desc: number; inkW: number; inkL: number };

/* ───────────────────────── font metrics ───────────────────────── */

const FALLBACK: Metrics = { cap: 0.7, asc: 0.95, desc: 0.25, inkW: 4.1 * 0.7 * 100, inkL: 0 };

/** Measures the font on a canvas at 100px (everything is returned per 1px of font size, except inkW / inkL: per 100px). */
function measureFont(family: string): Metrics {
  try {
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return FALLBACK;
    ctx.font = `${WEIGHT} 100px ${family}`;
    (ctx as unknown as { letterSpacing: string }).letterSpacing = `${BIG_LS * 100}px`;
    const h = ctx.measureText("H");
    const ideas = ctx.measureText("IDEAS");
    const cap = h.actualBoundingBoxAscent / 100;
    const asc = h.fontBoundingBoxAscent / 100;
    const desc = h.fontBoundingBoxDescent / 100;
    if (!(cap > 0.3) || !(asc > 0) || !(asc + desc > 0.5)) return FALLBACK;
    return { cap, asc, desc, inkW: ideas.actualBoundingBoxLeft + ideas.actualBoundingBoxRight, inkL: ideas.actualBoundingBoxLeft };
  } catch {
    return FALLBACK;
  }
}

/* ───────────────────────── one line that rises out of its baseline ───────────────────────── */

function RiseLine({
  text,
  fs,
  baseline,
  m,
  run,
  delay,
  ls,
  align,
  x,
}: {
  text: string;
  fs: number; // font size px
  baseline: number; // y of the baseline, px from the top of the panel
  m: Metrics;
  run: boolean;
  delay: number;
  ls: number; // letter spacing (em)
  align: "left" | "right";
  x: number; // left: px from the left edge to the origin of the first glyph · right: px from the right edge to the end of the last glyph
}) {
  const cap = m.cap * fs;
  const above = 0.14 * fs; // room above the capitals (apostrophe, round overshoot)
  const below = 0.04 * fs; // the mask's bottom edge sits just under the baseline (round overshoot) – that is where it "rises from"
  const top = baseline - cap - above;
  const h = cap + above + below;
  const lsPx = ls * fs;
  const spanTop = cap + above - ((m.asc - m.desc) / 2) * fs; // line-height 0 → the baseline sits (asc − desc) / 2 below the span's top
  return (
    <div aria-hidden style={{ position: "absolute", left: 0, right: 0, top, height: h, overflow: "hidden", pointerEvents: "none" }}>
      <span
        style={{
          position: "absolute",
          top: spanTop,
          ...(align === "left" ? { left: x } : { right: x - lsPx }), // (a negative letter-spacing also shortens the box after the last glyph)
          fontSize: fs,
          lineHeight: 0,
          letterSpacing: `${ls}em`,
          whiteSpace: "nowrap",
          transform: run ? "translate3d(0,0,0)" : `translate3d(0,${Math.ceil(h + 4)}px,0)`,
          transition: run ? `transform ${RISE_MS}ms ${EASE} ${delay}ms` : "none",
          willChange: "transform",
        }}
      >
        {text}
      </span>
    </div>
  );
}

/* ───────────────────────── the panel ───────────────────────── */

export default function IdeasPanel({ leftWidth = "41%" }: { leftWidth?: string }) {
  const [mounted, setMounted] = useState(false);
  const [rect, setRect] = useState<Rect | null>(null);
  const [dark, setDark] = useState(false);
  const [m, setM] = useState<Metrics>(FALLBACK);
  const [run, setRun] = useState(false);
  const { ready } = usePageTransition();
  const [covered, setCovered] = useState(false); // the info panel is fully opaque on top of us
  const panelRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => setMounted(true), []);

  /* theme */
  useLayoutEffect(() => {
    const clock = findLeftPanel();
    const check = () => setDark(detectDark(clock));
    check();
    const timers: number[] = [];
    const later = () => {
      check();
      timers.push(window.setTimeout(check, 120), window.setTimeout(check, 500));
    };
    const mo = new MutationObserver(later);
    const opts = { attributes: true, attributeFilter: ["class", "data-theme", "style"] };
    mo.observe(document.documentElement, opts);
    mo.observe(document.body, opts);
    if (clock) mo.observe(clock, opts);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", later);
    return () => {
      mo.disconnect();
      mq.removeEventListener("change", later);
      timers.forEach(clearTimeout);
    };
  }, []);

  /* rectangle: left + width = the left grid cell, top + height = work panel – the very same numbers the info panel uses */
  useLayoutEffect(() => {
    const clock = findLeftPanel();
    const work = document.querySelector<HTMLElement>(".work-root");
    let raf = 0;
    const measure = () => {
      if (!work) return;
      const wb = work.getBoundingClientRect();
      const cb = clock?.getBoundingClientRect();
      const snapped = snapRect({
        l: cb ? cb.left : 0,
        w: cb ? cb.width : (parseFloat(leftWidth) / 100) * window.innerWidth,
        t: wb.top,
        h: wb.height,
      });
      const next: Rect = { ...snapped, r: (clock && getComputedStyle(clock).borderRadius) || "16px" };
      setRect((p) => (p && p.l === next.l && p.w === next.w && p.t === next.t && p.h === next.h && p.r === next.r ? p : next));
    };
    measure();
    // the clock panel may still be settling when the work page mounts → follow it for the first two seconds
    const t0 = performance.now();
    const follow = () => {
      measure();
      if (performance.now() - t0 < 2000) raf = requestAnimationFrame(follow);
    };
    raf = requestAnimationFrame(follow);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    if (work) ro.observe(work);
    if (clock) ro.observe(clock);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
      ro.disconnect();
    };
  }, [leftWidth]);

  /* while the project info panel is fully opaque on top of us, hide completely (no hairline of red around its edges).
     NOTE: only the LEFT info panel counts. The detail view has a second [data-detail-viewport] element (the scroller on the
     right, always opaque) – the info panel is the one that is also a [data-work-portal]. */
  useEffect(() => {
    const SEL = "[data-work-portal][data-detail-viewport]";
    const update = () => {
      const d = document.querySelector<HTMLElement>(SEL);
      setCovered(!!d && parseFloat(getComputedStyle(d).opacity) >= 0.999);
    };
    const onTransition = (e: Event) => {
      const t = e.target as Element | null;
      if (!t?.matches?.(SEL) || (e as TransitionEvent).propertyName !== "opacity") return;
      if (e.type === "transitionend") update();
      else setCovered(false); // it starts fading (in or out): we must be there underneath
    };
    const types = ["transitionrun", "transitionstart", "transitionend", "transitioncancel"];
    types.forEach((t) => document.addEventListener(t, onTransition, true));
    const mo = new MutationObserver(update);
    mo.observe(document.body, { childList: true });
    update();
    return () => {
      types.forEach((t) => document.removeEventListener(t, onTransition, true));
      mo.disconnect();
    };
  }, []);

  /* font metrics (again whenever a font finishes loading) + start the rise once the font is there */
  useEffect(() => {
    let alive = true;
    let r1 = 0;
    let r2 = 0;
    const remeasure = () => {
      if (!alive || !panelRef.current) return;
      setM(measureFont(getComputedStyle(panelRef.current).fontFamily));
    };
    remeasure();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = () => {
      if (!alive) return;
      remeasure();
      r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() => alive && setRun(true));
      });
    };
    if (reduced) setRun(true);
    else if (document.fonts?.ready) document.fonts.ready.then(start);
    else start();
    document.fonts?.addEventListener("loadingdone", remeasure);
    return () => {
      alive = false;
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      document.fonts?.removeEventListener("loadingdone", remeasure);
    };
  }, [mounted]);

  /* layout, from the picture's measurements */
  const L = useMemo(() => {
    if (!rect) return null;
    const u = Math.min(rect.w / REF_W, rect.h / 640);
    const fsBig = clampN((100 * (IDEAS_INK_W * u)) / Math.max(1, m.inkW), 12, 600);
    const fsMid = fsBig * MID_RATIO;
    const band1 = Math.max(0, (rect.h - BAND2_H * u) * BAND1_SHARE);
    return {
      u,
      fsBig,
      fsMid,
      band1,
      band2: BAND2_H * u,
      ideasBase: band1 - IDEAS_BASE_GAP * u,
      midBase: (r: number) => band1 + (MID_BASE_0 + MID_PITCH * r) * u,
      lifeBase: band1 + BAND2_H * u + LIFE_BASE * u,
      ideasX: IDEAS_INK_LEFT * u + (m.inkL * fsBig) / 100, // origin of the first glyph, so that the INK starts at 34 (picture px)
      rightX: PAD_RIGHT * u,
    };
  }, [rect, m]);

  if (!mounted || typeof document === "undefined") return null;

  const fg = dark ? TEXT_DARK_THEME : TEXT_LIGHT_THEME;
  const d = (i: number) => START_MS + i * STAGGER_MS;

  return createPortal(
    <div
      ref={panelRef}
      role="img"
      aria-label="Ideas I’ve brought to life"
      className="pointer-events-none fixed z-[43] overflow-hidden"
      style={{
        ...(rect
          ? { left: rect.l, top: rect.t, width: rect.w, height: rect.h, borderRadius: rect.r }
          : { left: 0, top: 0, bottom: 0, width: leftWidth, borderRadius: 16 }),
        backgroundColor: RED,
        color: fg,
        transition: "color 700ms cubic-bezier(.45,.05,.25,1)",
        fontFamily: FONT,
        fontWeight: WEIGHT,
        fontKerning: "normal",
        textRendering: "geometricPrecision",
        WebkitFontSmoothing: "antialiased",
        userSelect: "none",
        contain: "paint",
        visibility: covered ? "hidden" : "visible",
      }}
    >
      {L && (
        <>
          {/* the darker band behind “I’VE BROUGHT TO” */}
          <div aria-hidden style={{ position: "absolute", left: 0, right: 0, top: L.band1, height: L.band2, backgroundColor: RED_DARK }} />

          <RiseLine text="IDEAS" fs={L.fsBig} baseline={L.ideasBase} m={m} run={run && ready} delay={d(0)} ls={BIG_LS} align="left" x={L.ideasX} />
          <RiseLine text="I’VE" fs={L.fsMid} baseline={L.midBase(0)} m={m} run={run && ready} delay={d(1)} ls={MID_LS} align="right" x={L.rightX} />
          <RiseLine text="BROUGHT" fs={L.fsMid} baseline={L.midBase(1)} m={m} run={run && ready} delay={d(2)} ls={MID_LS} align="right" x={L.rightX} />
          <RiseLine text="TO" fs={L.fsMid} baseline={L.midBase(2)} m={m} run={run && ready} delay={d(3)} ls={MID_LS} align="right" x={L.rightX} />
          <RiseLine text="LIFE" fs={L.fsBig} baseline={L.lifeBase} m={m} run={run && ready} delay={d(4)} ls={BIG_LS} align="right" x={L.rightX} />
        </>
      )}
    </div>,
    document.body,
  );
}

function clampN(v: number, a: number, b: number) {
  return Math.min(b, Math.max(a, v));
}
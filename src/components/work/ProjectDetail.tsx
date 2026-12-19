"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import RollText from "@/components/RollText";
import ScrambleText from "./ScrambleText";
import { coverImageVars, previewYear, type GalleryBlock, type Project } from "./Projects";

/**
 * ProjectDetail — opened from WorkSection.
 *
 * OPEN   The cover is already full-bleed, so the hero is the SAME picture in the SAME place: the dark veil
 *        lifts quickly (picture brightens) while the picture eases OUT of its zoom; the titles (owned by
 *        WorkSection) fade away.
 *          desktop  the info panel cross-fades in over the clock half – the title rises out of a mask and every
 *                   line of text resolves character by character in random order (accent flash).
 *          mobile   the project title rises in BIG on the cover picture. The details (info sheet) only open
 *                   from the "i" button – the gallery itself is pictures only.
 * CLOSE  everything plays backwards (picture zooms back in, veil + titles return), then this component unmounts
 *        and the carousel is exactly as left.
 * NEXT   (desktop + mobile, identical) the NEXT word slides up out of its mask, the current texts sink away, the
 *        next picture grows from its block straight to the full panel, the left panel never shows the clock –
 *        it stays in place and only its background cross-fades to the new colour – then the new title rises and
 *        the new texts resolve. This component stays mounted for the whole trip – only `project` changes.
 * IMAGE  clicking a gallery picture opens a lightbox: the picture grows from where it sits to the centre of a
 *        black stage. Desktop: counter, PREV / NEXT, CLOSE (+ arrow keys + wheel). Mobile: counter, CLOSE and
 *        swipe left / right (swipe down closes). Changing picture is a smooth slide.
 *
 * The info panel always takes its HEIGHT (and corner radius) from the work panel and its LEFT / WIDTH from the
 * clock panel, and it follows the light / dark theme (colours are inverted in dark mode).
 */

const MONO = 'var(--font-mono, ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace)';
const EASE = "cubic-bezier(.16,1,.3,1)";
const SMOOTH = "cubic-bezier(.4,0,.2,1)";
const QUINT = "cubic-bezier(.22,1,.36,1)"; // gallery entry curve – fitted to the reference footage frame by frame
const MOVE = "cubic-bezier(.76,0,.24,1)";
const FADE = "cubic-bezier(.45,.05,.25,1)"; // soft ease-in-out for the detail <-> clock cross-fade (entry)
const FADE_OUT = "cubic-bezier(.37,0,.63,1)"; // sine ease-in-out: the gentlest curve, used for the exit
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const wrapIdx = (x: number, n: number) => ((((x + n / 2) % n) + n) % n) - n / 2;

/** live numbers shared by WorkSection so the hero matches the cover pixel for pixel */
export type CoverGeo = { shade: number; zoom: number; rest: number };

type Props = {
  project: Project;
  next: Project;
  isDesktop: boolean;
  leftWidth: string;
  geo: CoverGeo;
  onCloseStart: () => void;
  onClose: () => void;
  onNext: () => void;
};

/* ───────────────────────── theme ───────────────────────── */

const lum = (css: string) => {
  const m = css.match(/[\d.]+/g);
  if (!m || m.length < 3) return null;
  const [r, g, b] = m.map(Number);
  const a = m[3] !== undefined ? Number(m[3]) : 1;
  if (a < 0.5) return null;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

/** dark when the clock panel (which already follows the theme) is dark; falls back to <html> hints */
function detectDark(clock: Element | null) {
  if (clock) {
    const l = lum(getComputedStyle(clock).backgroundColor);
    if (l !== null) return l < 0.5;
  }
  const root = document.documentElement;
  const hint = `${root.className} ${root.getAttribute("data-theme") ?? ""} ${document.body.className}`.toLowerCase();
  if (/\bdark\b/.test(hint)) return true;
  if (/\blight\b/.test(hint)) return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function Palette(project: Project, dark: boolean) {
  return dark
    ? {
        bg: project.tintDark ?? `color-mix(in srgb, ${project.tint} 11%, #0a0a0a)`,
        fg: "#f4ece6",
        mute: "rgba(244,236,230,.5)",
        line: "rgba(244,236,230,.16)",
        sheetLine: "rgba(244,236,230,.14)",
      }
    : { bg: project.tint, fg: "#0b0b0b", mute: "rgba(0,0,0,.45)", line: "rgba(0,0,0,.14)", sheetLine: "rgba(0,0,0,.12)" };
}

function Label({ children, color, run, delay = 0 }: { children: string; color: string; run: boolean; delay?: number }) {
  return <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: "0.08em", color }}><ScrambleText text={children} run={run} delay={delay} duration={320} /></div>;
}

const infoValue: React.CSSProperties = { margin: "7px 0 0", fontSize: 12, lineHeight: 1.45 };

/* ───────────────────────── pieces ───────────────────────── */

/**
 * text rises out of a mask (used for the big titles).
 * The hidden position is pushed well past the mask (100% + 0.5em, not a bare 112%): with tight line-heights the tops of
 * the letters otherwise stay inside the mask as a thin sliver. `visibility` is switched off once the sink has finished,
 * so nothing can ever linger – and switched on instantly when the rise starts.
 */
function Rise({ show, delay = 0, children }: { show: boolean; delay?: number; children: React.ReactNode }) {
  return (
    <span style={{ display: "block", overflow: "hidden", paddingBottom: "0.16em", marginBottom: "-0.16em" }}>
      <span
        style={{
          display: "block",
          transform: show ? "translate3d(0,0,0)" : "translate3d(0,calc(100% + 0.5em),0)",
          visibility: show ? "visible" : "hidden",
          transition: show
            ? `transform 1000ms ${EASE} ${delay}ms, visibility 0s linear 0s`
            : `transform 300ms ${SMOOTH}, visibility 0s linear 320ms`,
          willChange: "transform",
        }}
      >
        {children}
      </span>
    </span>
  );
}

function Hero({
  project,
  geo,
  shown,
  closing,
  startShade,
  isDesktop,
  textShown,
}: {
  project: Project;
  geo: CoverGeo;
  shown: boolean;
  closing: boolean;
  startShade: number;
  isDesktop: boolean;
  textShown: boolean;
}) {
  return (
    <div data-cursor="SCROLL DOWN" style={{ position: "relative", height: "100cqh", overflow: "hidden", flex: "none" }}>
      {/* same cover-sized picture as the carousel: rests at `zoom`, eases out to 1 when opened, back in on close */}
      <div
        className="work-responsive-cover"
        style={{
          position: "absolute",
          inset: 0,
          ...coverImageVars(project),
          backgroundSize: "cover",
          backgroundPosition: "center",
          transform: `scale(${shown ? 1 : geo.zoom})`,
          transition: `transform ${shown ? 1500 : 950}ms ${EASE}`,
          willChange: "transform",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "#000",
          opacity: shown ? 0 : closing ? geo.rest : startShade,
          transition: `opacity ${shown ? 650 : 800}ms ${shown ? "cubic-bezier(.22,.8,.3,1)" : SMOOTH}`,
          pointerEvents: "none",
        }}
      />

      {/* phones / tablets: the project title sits BIG on the cover (the details live behind the "i" button) */}
      {!isDesktop && (
        <>
          <div
            aria-hidden
            style={{
              position: "absolute",
              inset: 0,
              background: "linear-gradient(180deg, rgba(0,0,0,.34) 0%, rgba(0,0,0,.12) 38%, rgba(0,0,0,0) 62%)",
              opacity: textShown ? 1 : 0,
              transition: `opacity 700ms ${SMOOTH}`,
              pointerEvents: "none",
            }}
          />
          <h1
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: "max(104px, 15cqh)",
              margin: 0,
              padding: "0 14px",
              textAlign: "center",
              color: "#fff",
              textTransform: "uppercase",
              fontWeight: 800,
              fontSize: "clamp(32px, 12.2vw, 110px)",
              lineHeight: 0.96,
              letterSpacing: "-0.01em",
              overflowWrap: "anywhere",
              pointerEvents: "none",
            }}
          >
            <Rise show={textShown} delay={380}>
              {project.title}
            </Rise>
          </h1>
        </>
      )}
    </div>
  );
}

/** a video's still frame – generated next to the video by scripts/optimize-media.mjs (name.mp4 → name.poster.webp) */
const posterOf = (src: string) => src.replace(/\.(mp4|webm|mov)$/i, ".poster.webp");

/**
 * A gallery video. Nothing is downloaded until `active` (the picture's card has been released / the lightbox slide is
 * near), the poster frame covers the box meanwhile, and it only PLAYS while it is actually on screen – so a page full
 * of videos never decodes more than the one or two you can see.
 */
function GalleryVideo({ b, style, active, playing }: { b: GalleryBlock; style: React.CSSProperties; active: boolean; playing?: boolean }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [vis, setVis] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return setVis(true);
    const io = new IntersectionObserver(([e]) => setVis(e.isIntersecting), { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const shouldPlay = active && (playing ?? vis);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (shouldPlay) v.play().catch(() => {});
    else v.pause();
  }, [shouldPlay]);
  return (
    <video
      ref={ref}
      src={active ? b.src : undefined}
      poster={posterOf(b.src)}
      muted
      loop
      playsInline
      disablePictureInPicture
      preload={active ? "auto" : "none"}
      style={style}
    />
  );
}

function GalleryMedia({ b, style, active = true, playing }: { b: GalleryBlock; style: React.CSSProperties; active?: boolean; playing?: boolean }) {
  if (b.type === "video") return <GalleryVideo b={b} style={style} active={active} playing={playing} />;
  // eager on purpose: a lazy <img> inside a hidden (opacity 0 / scaled) card is what made pictures pop in late
  return <img src={b.src} alt="" decoding="async" draggable={false} style={style} />;
}

/* ───────────────────────── gallery ───────────────────────── */

const GAP = 10; // padding around the gallery AND gap between pictures (matches the reference)
const RADIUS = 10; // rounded corners of every picture / video

/**
 * Pictures are fetched AND decoded ahead of time (3 at a time, in gallery order) the moment a project opens, and the
 * decoded bitmaps are held while it is open. A card is only released to grow once its pictures are ready, so it can
 * never grow empty, and the first frame of its growth never has to decode a big picture (that was the stutter).
 * Videos are represented by their poster frame; the video itself starts downloading when its card is released.
 */
type Held = { p: Promise<void>; img: HTMLImageElement };
const held = new Map<string, Held>();
const urlOf = (b: GalleryBlock) => (b.type === "video" ? posterOf(b.src) : b.src);

function preloadBlock(b: GalleryBlock): Promise<void> {
  const url = urlOf(b);
  const hit = held.get(url);
  if (hit) return hit.p;
  const img = new Image();
  img.decoding = "async";
  const p = new Promise<void>((resolve) => {
    const done = () => resolve(); // a missing file must never block the gallery
    img.onerror = done;
    img.src = url;
    if (typeof img.decode === "function") img.decode().then(done, done);
    else img.onload = done;
  });
  held.set(url, { p, img });
  return p;
}

function holdProject(gallery: GalleryBlock[]) {
  let alive = true;
  let next = 0;
  let running = 0;
  const pump = () => {
    while (alive && running < 3 && next < gallery.length) {
      running++;
      preloadBlock(gallery[next++]).then(() => {
        running--;
        pump();
      });
    }
  };
  pump();
  return () => {
    alive = false;
    gallery.forEach((b) => held.delete(urlOf(b))); // free the decoded bitmaps (the HTTP cache keeps the files)
  };
}

/** warm the browser cache with the first pictures of a project – call it when its cover becomes active / hovered */
export function prefetchProjectMedia(project: Project, count = 3) {
  if (typeof Image === "undefined") return;
  project.gallery.slice(0, count).forEach((b) => {
    const im = new Image();
    im.decoding = "async";
    im.src = urlOf(b);
  });
}

/** natural aspect ratios are cached per file, so re-opening a project never re-measures */
const ratioCache = new Map<string, number>();

/** reads the REAL width / height of an image or video – only used for files that have no entry in galleryMeta.ts */
function measureRatio(b: GalleryBlock): Promise<number> {
  if (b.known) return Promise.resolve(b.ratio);
  const cached = ratioCache.get(b.src);
  if (cached) return Promise.resolve(cached);
  return new Promise((resolve) => {
    let finished = false;
    const done = (r: number | null) => {
      if (finished) return;
      finished = true;
      const ok = !!r && Number.isFinite(r) && r > 0;
      if (ok) ratioCache.set(b.src, r as number);
      resolve(ok ? (r as number) : b.ratio);
    };
    window.setTimeout(() => done(null), 3000);
    // videos: the poster is a frame of the video, so it has the video's ratio and is tiny compared with the video
    const im = new Image();
    im.onload = () => done(im.naturalWidth / im.naturalHeight);
    im.onerror = () => done(null);
    im.src = urlOf(b);
  });
}

/**
 * Gallery blocks carrying their true ratios. Ratios from galleryMeta.ts are used instantly (nothing to wait for);
 * only unknown files are measured, in the background – the gallery never waits for it.
 */
function useMeasuredGallery(gallery: GalleryBlock[], key: string) {
  const allKnown = useMemo(() => gallery.every((b) => b.known), [gallery]);
  const [measured, setMeasured] = useState<{ key: string; ratios: number[] } | null>(null);
  useEffect(() => {
    if (allKnown) return;
    let alive = true;
    Promise.all(gallery.map(measureRatio)).then((ratios) => {
      if (alive) setMeasured({ key, ratios });
    });
    return () => {
      alive = false;
    };
  }, [gallery, key, allKnown]);
  const ready = !allKnown && measured?.key === key;
  return useMemo(() => (ready ? gallery.map((b, i) => ({ ...b, ratio: measured!.ratios[i] ?? b.ratio })) : gallery), [ready, gallery, measured]);
}

type Item = { i: number; b: GalleryBlock };

/**
 * Two neighbouring portrait / square pictures share a row (equal height, each as wide as its own ratio asks);
 * everything else gets a row of its own. Mobile is always one picture per row.
 */
function buildRows(blocks: GalleryBlock[], pair: boolean): Item[][] {
  const rows: Item[][] = [];
  for (let k = 0; k < blocks.length; ) {
    const a = { i: k, b: blocks[k] };
    const n = blocks[k + 1];
    if (pair && n && a.b.ratio < 1.15 && n.ratio < 1.15) {
      rows.push([a, { i: k + 1, b: n }]);
      k += 2;
    } else {
      rows.push([a]);
      k += 1;
    }
  }
  return rows;
}

/**
 * Gallery entry – reproduced from the reference footage (30 fps, measured frame by frame):
 *   • every picture / video is a card that grows from scale .3 → 1 around its own BOTTOM-RIGHT corner
 *     (its right edge never moves; the picture inside, and the rounded corners, scale with it)
 *   • opacity goes 0 → 1 on the very same curve (cubic-bezier(.22,1,.36,1), ≈1.3 s)
 *   • no stagger inside a row: both pictures of a row start on the same frame
 *   • a row fires once, as soon as its top passes ≈60 % of the way down the scroller (phones: as it touches the bottom)
 *
 * What the old version got wrong, and what this one does instead:
 *   1. every row had its own IntersectionObserver, so a fast scroll released all of them in the same frame.
 *      → ONE controller now owns the whole gallery. Rows that are about to appear go through a queue and are released
 *        ONE BY ONE, STAGGER ms apart, top to bottom – exactly the "one after the other" of the reference.
 *   2. rows you have already scrolled PAST are shown instantly (no animation) – nobody sees them animate, and it means
 *      there is never an empty hole behind you or when you scroll back up.
 *   3. the whole gallery waited for every file to be measured (a 47 MB video's metadata took seconds) before anything
 *      could appear. → ratios now come from galleryMeta.ts, nothing is measured, nothing waits.
 *   4. a card is released only after its pictures are fetched + decoded (see preloadBlock), so it never grows empty.
 */
const ENTRY_FROM = 0.3;
const ENTRY_MS = 1300;
const STAGGER = 150; // gap between two rows released by the same fast scroll
const READY_TIMEOUT = 1500; // never hold a row back longer than this for a slow file

type Mode = "anim" | "instant";
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

function Gallery({
  rows,
  desktop,
  scrollerRef,
  onOpen,
  setRef,
  keyPrefix,
}: {
  rows: Item[][];
  desktop: boolean;
  scrollerRef: React.RefObject<HTMLDivElement | null>;
  onOpen: (i: number) => void;
  setRef: (i: number, el: HTMLDivElement | null) => void;
  keyPrefix: string;
}) {
  const [modes, setModes] = useState<Record<number, Mode>>({});
  const modesRef = useRef<Record<number, Mode>>({});
  const queued = useRef<Set<number>>(new Set());
  const queue = useRef<number[]>([]);
  const draining = useRef(false);
  const alive = useRef(true);
  const rowEls = useRef<(HTMLDivElement | null)[]>([]);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  const mark = useCallback((ri: number, m: Mode) => {
    if (modesRef.current[ri]) return;
    modesRef.current = { ...modesRef.current, [ri]: m };
    setModes(modesRef.current);
  }, []);

  const isPassed = useCallback(
    (ri: number) => {
      const el = rowEls.current[ri];
      const sc = scrollerRef.current;
      if (!el || !sc) return false;
      return el.getBoundingClientRect().bottom < sc.getBoundingClientRect().top;
    },
    [scrollerRef],
  );

  /** releases queued rows one at a time, top to bottom */
  const drain = useCallback(async () => {
    if (draining.current) return;
    draining.current = true;
    try {
      while (alive.current && queue.current.length) {
        queue.current.sort((a, b) => a - b);
        const ri = queue.current.shift() as number;
        if (modesRef.current[ri]) continue;
        if (isPassed(ri)) {
          mark(ri, "instant"); // scrolled past while waiting
          continue;
        }
        const items = rowsRef.current[ri];
        if (items) await Promise.race([Promise.all(items.map((it) => preloadBlock(it.b))), sleep(READY_TIMEOUT)]);
        if (!alive.current) return;
        mark(ri, isPassed(ri) ? "instant" : "anim");
        await sleep(STAGGER);
      }
    } finally {
      draining.current = false;
    }
  }, [isPassed, mark]);

  const scan = useCallback(() => {
    const sc = scrollerRef.current;
    if (!sc) return;
    const s = sc.getBoundingClientRect();
    const line = s.top + sc.clientHeight * (desktop ? 0.6 : 1.12);
    rowEls.current.forEach((el, ri) => {
      if (!el || modesRef.current[ri] || queued.current.has(ri)) return;
      const r = el.getBoundingClientRect();
      if (r.bottom < s.top) {
        mark(ri, "instant"); // already above the fold: just be there
      } else if (r.top < line) {
        queued.current.add(ri);
        queue.current.push(ri);
      }
    });
    if (queue.current.length) drain();
  }, [scrollerRef, desktop, mark, drain]);

  useEffect(() => {
    alive.current = true;
    queued.current.clear(); // a remount (React Strict Mode in dev) must not inherit half-drained state
    queue.current = [];
    const sc = scrollerRef.current;
    if (!sc) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      rowsRef.current.forEach((_, ri) => mark(ri, "instant"));
      return;
    }
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        scan();
      });
    };
    sc.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const r1 = requestAnimationFrame(() => requestAnimationFrame(scan)); // first look, once the hero has its height
    return () => {
      alive.current = false;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(r1);
      sc.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [scrollerRef, scan, mark]);

  return (
    <>
      {rows.map((row, ri) => (
        <GalleryRow
          key={`${keyPrefix}-r${ri}`}
          keyPrefix={keyPrefix}
          items={row}
          mode={modes[ri]}
          rowRef={(el) => {
            rowEls.current[ri] = el;
          }}
          onOpen={onOpen}
          setRef={setRef}
        />
      ))}
    </>
  );
}

function GalleryRow({
  items,
  mode,
  rowRef,
  onOpen,
  setRef,
  keyPrefix,
}: {
  items: Item[];
  mode: Mode | undefined;
  rowRef: (el: HTMLDivElement | null) => void;
  onOpen: (i: number) => void;
  setRef: (i: number, el: HTMLDivElement | null) => void;
  keyPrefix: string;
}) {
  return (
    // the ROW (never transformed) is what gets measured, so the scaled-down cards can't confuse the trigger
    <div ref={rowRef} style={{ display: "flex", alignItems: "flex-start", gap: GAP }}>
      {items.map((it) => (
        <Block key={`${keyPrefix}-${it.i}`} b={it.b} single={items.length === 1} mode={mode} onOpen={() => onOpen(it.i)} innerRef={(el) => setRef(it.i, el)} />
      ))}
    </div>
  );
}

/** One gallery picture / video. The outer box only does layout (the lightbox measures it); the card inside animates. */
function Block({
  b,
  single,
  mode,
  onOpen,
  innerRef,
}: {
  b: GalleryBlock;
  single: boolean;
  mode: Mode | undefined;
  onOpen: () => void;
  innerRef: (el: HTMLDivElement | null) => void;
}) {
  const inView = !!mode;
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (mode !== "anim") return;
    const t = window.setTimeout(() => setSettled(true), ENTRY_MS + 120);
    return () => clearTimeout(t);
  }, [mode]);
  const animating = mode === "anim" && !settled;
  return (
    <div
      ref={innerRef}
      data-cursor="FOCUS"
      role="button"
      aria-label={b.type === "video" ? "View video" : "View picture"}
      onClick={onOpen}
      style={{
        position: "relative",
        flex: `${b.ratio} 1 0%`,
        minWidth: 0,
        aspectRatio: String(b.ratio),
        // a lone tall picture must not become taller than the panel itself
        ...(single ? { maxWidth: `calc(92cqh * ${b.ratio})`, marginInline: "auto" } : null),
        pointerEvents: inView ? "auto" : "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          overflow: "hidden",
          borderRadius: RADIUS,
          transformOrigin: "100% 100%",
          opacity: inView ? 1 : 0,
          transform: inView ? "scale(1)" : `scale(${ENTRY_FROM})`,
          transition: mode === "anim" ? `transform ${ENTRY_MS}ms ${QUINT}, opacity ${ENTRY_MS}ms ${QUINT}` : "none",
          // a compositor layer only while it is actually growing (a layer per card for the whole page eats phone memory)
          willChange: animating ? "transform, opacity" : "auto",
          background: "#222", // never a see-through hole while the picture paints its first frame
        }}
      >
        <GalleryMedia
          b={b}
          active={inView}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover", // the box already has the file's own ratio, so nothing is actually cropped
            display: "block",
          }}
        />
      </div>
    </div>
  );
}

/** the two square buttons at the bottom corners of the mobile detail view */
const mobileBtn: React.CSSProperties = {
  background: "#fdf1ee",
  color: "#111",
  border: "1px solid rgba(0,0,0,.08)",
  borderRadius: 9,
  padding: 0,
  boxShadow: "0 2px 10px rgba(0,0,0,.25)",
  WebkitTapHighlightColor: "transparent",
};

/* ───────────────────────── lightbox ───────────────────────── */

type Box = { l: number; t: number; w: number; h: number };

const lbBtn: React.CSSProperties = {
  background: "none",
  border: 0,
  padding: "8px 0",
  color: "#fff",
  fontFamily: MONO,
  fontSize: 12,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  cursor: "pointer",
  WebkitTapHighlightColor: "transparent",
};

/**
 * Full stage (clock half + work half on desktop, the whole screen on phones).
 * All pictures sit side by side on an invisible strip; changing picture slides the strip (smooth), a swipe drags it.
 */
function Lightbox({
  blocks,
  startIndex,
  isDesktop,
  getBox,
  getSource,
  onClose,
}: {
  blocks: GalleryBlock[];
  startIndex: number;
  isDesktop: boolean;
  getBox: () => Box;
  getSource: (i: number) => HTMLElement | null;
  onClose: () => void;
}) {
  const N = blocks.length;
  const [box, setBox] = useState<Box>(getBox);
  const [cur, setCur] = useState(startIndex);
  const [barOn, setBarOn] = useState(false);

  const backRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const slideEls = useRef<(HTMLDivElement | null)[]>([]);
  const flipEls = useRef<(HTMLDivElement | null)[]>([]);
  const curRef = useRef(startIndex);
  const posRef = useRef(startIndex); // the strip position in pictures (fractional while moving / dragging)
  const tweenTo = useRef(startIndex); // integer picture the strip is heading to
  const tweenRaf = useRef(0);
  const dragBase = useRef(startIndex);
  const closing = useRef(false);
  const closed = useRef(false);
  const lastNav = useRef(0);
  const boxRef = useRef(box);
  boxRef.current = box;

  /* geometry of the picture stage */
  const padT = isDesktop ? 48 : 64;
  const padB = isDesktop ? 112 : 104;
  const padX = isDesktop ? Math.max(40, box.w * 0.08) : 14;
  const maxW = Math.max(60, box.w - padX * 2);
  const maxH = Math.max(60, box.h - padT - padB);
  const fit = (b: GalleryBlock) => {
    const w = Math.min(maxW, maxH * b.ratio);
    return { w, h: w / b.ratio };
  };

  /**
   * ONE number (`posRef`) positions every picture: picture i sits at wrap(i − pos) × stageWidth.
   * The wrap-around happens at ±N/2 pictures, i.e. always far outside the stage, so a picture can never be seen
   * jumping or flying across (the old per-picture CSS transitions swept the wrapping picture through the middle,
   * and went the wrong way with two pictures). Written straight to the DOM, so dragging and tweening are the same code.
   */
  const render = useCallback(() => {
    const bw = boxRef.current.w;
    const pos = posRef.current;
    for (let i = 0; i < N; i++) {
      const el = slideEls.current[i];
      if (!el) continue;
      const off = wrapIdx(i - pos, N);
      el.style.transition = "none";
      el.style.transform = `translate3d(${off * bw}px,0,0)`;
      el.style.visibility = Math.abs(off) < 1.02 ? "visible" : "hidden";
    }
    const c = ((Math.round(pos) % N) + N) % N;
    if (c !== curRef.current) {
      curRef.current = c;
      setCur(c);
    }
  }, [N]);

  /** ease the strip to `to` (ease-out, so it also feels right when a new swipe interrupts a running one) */
  const animateTo = useCallback(
    (to: number, dur = 620) => {
      cancelAnimationFrame(tweenRaf.current);
      const from = posRef.current;
      if (Math.abs(to - from) < 0.0005) {
        posRef.current = to;
        render();
        return;
      }
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / dur);
        posRef.current = from + (to - from) * (1 - Math.pow(1 - k, 4));
        render();
        if (k < 1) tweenRaf.current = requestAnimationFrame(step);
      };
      tweenRaf.current = requestAnimationFrame(step);
    },
    [render],
  );

  useEffect(() => () => cancelAnimationFrame(tweenRaf.current), []);

  const finishClose = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    onClose();
  }, [onClose]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    setBarOn(false);
    cancelAnimationFrame(tweenRaf.current);
    posRef.current = tweenTo.current; // settle the strip so the picture we close onto sits exactly in place
    render();
    const i = ((tweenTo.current % N) + N) % N;
    const src = getSource(i);
    const flip = flipEls.current[i];
    const slide = slideEls.current[i];
    const dur = 700;
    backRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur * 0.85, delay: dur * 0.2, easing: SMOOTH, fill: "forwards" });
    if (src && flip && slide) {
      // the gallery may have been left far from the picture we are closing onto → bring it into view first
      const sc = src.closest<HTMLElement>("[data-scroller]");
      if (sc) {
        const sr = sc.getBoundingClientRect();
        const r0 = src.getBoundingClientRect();
        if (r0.bottom < sr.top + 40 || r0.top > sr.bottom - 40) sc.scrollTop += r0.top + r0.height / 2 - (sr.top + sr.height / 2);
      }
      const a = src.getBoundingClientRect();
      const b = slide.getBoundingClientRect();
      const dx = a.left + a.width / 2 - (b.left + b.width / 2);
      const dy = a.top + a.height / 2 - (b.top + b.height / 2);
      const s = a.width / Math.max(1, b.width);
      const anim = flip.animate([{ transform: "translate3d(0,0,0) scale(1)" }, { transform: `translate3d(${dx}px,${dy}px,0) scale(${s})` }], {
        duration: dur,
        easing: MOVE,
        fill: "forwards",
      });
      anim.onfinish = finishClose;
    }
    window.setTimeout(finishClose, dur + 260);
  }, [getSource, finishClose, render, N]);

  const go = useCallback(
    (dir: number, force = false) => {
      if (closing.current || N < 2) return;
      const now = performance.now();
      if (!force && now - lastNav.current < 140) return;
      lastNav.current = now;
      tweenTo.current += dir; // chain from where the strip is already heading
      animateTo(tweenTo.current);
    },
    [N, animateTo],
  );

  /* mount: put every picture in place, then grow the clicked one from where it sits in the gallery */
  useLayoutEffect(() => {
    posRef.current = startIndex;
    tweenTo.current = startIndex;
    render();
    const src = getSource(startIndex);
    const flip = flipEls.current[startIndex];
    const slide = slideEls.current[startIndex];
    if (src && flip && slide) {
      const a = src.getBoundingClientRect();
      const b = slide.getBoundingClientRect();
      const dx = a.left + a.width / 2 - (b.left + b.width / 2);
      const dy = a.top + a.height / 2 - (b.top + b.height / 2);
      const s = a.width / Math.max(1, b.width);
      const anim = flip.animate([{ transform: `translate3d(${dx}px,${dy}px,0) scale(${s})` }, { transform: "translate3d(0,0,0) scale(1)" }], {
        duration: 820,
        easing: MOVE,
        fill: "both",
      });
      anim.onfinish = () => anim.cancel();
    }
    backRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: SMOOTH, fill: "forwards" });
    const t = window.setTimeout(() => setBarOn(true), 420);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* stage resized → re-measure and re-place without animation */
  useEffect(() => {
    const onResize = () => setBox(getBox());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [getBox]);
  useLayoutEffect(() => {
    render();
  }, [box.w, box.h, render]);

  /* keyboard (Esc closes ONLY the lightbox) + wheel */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        close();
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") go(1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(-1);
    };
    window.addEventListener("keydown", onKey, true);

    const el = rootRef.current;
    let lastEvt = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      const fresh = now - lastEvt > 140; // one gesture = one picture, however long the trackpad keeps gliding
      lastEvt = now;
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (!fresh || Math.abs(d) < 4) return;
      go(d > 0 ? 1 : -1);
    };
    el?.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKey, true);
      el?.removeEventListener("wheel", onWheel);
    };
  }, [close, go]);

  /* swipe: left / right changes picture, down closes */
  const sw = useRef({ id: -1, x0: 0, y0: 0, t0: 0, dx: 0, dy: 0, axis: "" as "" | "x" | "y" });
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" || closing.current) return;
    if ((e.target as HTMLElement).closest("[data-lb-ui]")) return;
    sw.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), dx: 0, dy: 0, axis: "" };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    cancelAnimationFrame(tweenRaf.current); // grab the strip wherever it is – the finger takes over from here
    dragBase.current = posRef.current;
  };
  const onMove = (e: React.PointerEvent) => {
    const s = sw.current;
    if (s.id !== e.pointerId) return;
    s.dx = e.clientX - s.x0;
    s.dy = e.clientY - s.y0;
    if (!s.axis && Math.max(Math.abs(s.dx), Math.abs(s.dy)) > 8) s.axis = Math.abs(s.dx) > Math.abs(s.dy) ? "x" : "y";
    if (s.axis === "x") {
      posRef.current = dragBase.current - s.dx / Math.max(1, boxRef.current.w);
      render();
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const s = sw.current;
    if (s.id !== e.pointerId) return;
    s.id = -1;
    const v = s.dx / Math.max(1, performance.now() - s.t0);
    if (s.axis === "x") {
      const flick = Math.abs(s.dx) > 60 || Math.abs(v) > 0.45;
      if (flick && N > 1) tweenTo.current += s.dx < 0 ? 1 : -1;
      lastNav.current = performance.now();
      animateTo(tweenTo.current);
    } else {
      animateTo(tweenTo.current); // a tap / vertical move: carry on to where the strip was heading
      if (s.axis === "y" && s.dy > 110) close();
    }
  };

  return createPortal(
    <div
      ref={rootRef}
      data-work-portal
      data-lightbox
      className="fixed z-[55] overflow-hidden select-none"
      style={{
        left: box.l,
        top: box.t,
        width: box.w,
        height: box.h,
        borderRadius: isDesktop ? 16 : 0,
        touchAction: "none",
      }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <style>{`@keyframes lb-nudge{0%,100%{transform:translateX(0)}50%{transform:translateX(6px)}}.lb-nudge{animation:lb-nudge 1.6s ${SMOOTH} infinite}`}</style>
      <div ref={backRef} style={{ position: "absolute", inset: 0, background: "#050505", opacity: 0 }} />

      {blocks.map((b, i) => {
        const f = fit(b);
        return (
          <div
            key={i}
            ref={(el) => {
              slideEls.current[i] = el;
            }}
            style={{ position: "absolute", left: (box.w - f.w) / 2, top: padT + (maxH - f.h) / 2, width: f.w, height: f.h, willChange: "transform" }}
          >
            <div
              ref={(el) => {
                flipEls.current[i] = el;
              }}
              style={{ width: "100%", height: "100%", borderRadius: RADIUS, overflow: "hidden", willChange: "transform" }}
            >
              <GalleryMedia b={b} active={Math.abs(wrapIdx(i - cur, N)) <= 1} playing={i === cur} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
            </div>
          </div>
        );
      })}

      {/* bottom bar — desktop: counter · PREV ■ NEXT · CLOSE   |   mobile: counter · CLOSE (swipe to browse) */}
      <div
        data-lb-ui
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: isDesktop ? 38 : "max(26px, env(safe-area-inset-bottom))",
          display: "grid",
          gridTemplateColumns: "1fr auto 1fr",
          alignItems: "center",
          padding: isDesktop ? "0 max(32px, 9%)" : "0 22px",
          opacity: barOn ? 1 : 0,
          transition: `opacity ${barOn ? 450 : 200}ms ${SMOOTH}`,
          pointerEvents: barOn ? "auto" : "none",
          fontFamily: MONO,
          fontSize: 12,
          letterSpacing: "0.06em",
        }}
      >
        <span style={{ justifySelf: "start" }}>
          <span style={{ color: "#fff" }}>{cur + 1}</span>
          <span style={{ color: "rgba(255,255,255,.4)" }}>/{N}</span>
        </span>

        {isDesktop && (
          <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button type="button" data-cursor="" onClick={() => go(-1)} style={lbBtn}>
              Prev
            </button>
            <span style={{ width: 5, height: 5, background: "rgba(255,255,255,.4)" }} />
            <button type="button" data-cursor="" onClick={() => go(1)} style={lbBtn}>
              Next
            </button>
          </span>
        )}

        {!isDesktop && (
          <span aria-hidden style={{ display: "flex", alignItems: "center", gap: 8, color: "rgba(255,255,255,.6)", visibility: N > 1 ? "visible" : "hidden" }}>
            SWIPE
            <span className="lb-nudge" style={{ display: "inline-block" }}>
              →
            </span>
          </span>
        )}

        <button type="button" data-cursor="" onClick={close} style={{ ...lbBtn, justifySelf: "end" }}>
          Close
        </button>
      </div>
    </div>,
    document.body,
  );
}

/* ───────────────────────── main ───────────────────────── */

type PanelRect = { l: number; t: number; w: number; h: number; r: string };
/** the picture that grows out of the NEXT block: start rect (x, y, w, h) → whole panel (W × H) */
type Morph = { W: number; H: number; x: number; y: number; w: number; h: number; project: Project };

export default function ProjectDetail({ project, next, isDesktop, leftWidth, geo, onCloseStart, onClose, onNext }: Props) {
  const [shown, setShown] = useState(false);
  const [closing, setClosing] = useState(false);
  const [leaving, setLeaving] = useState(false); // NEXT is travelling
  const [textShown, setTextShown] = useState(false); // drives every text reveal (info panel / cover title)
  const [morph, setMorph] = useState<Morph | null>(null);
  const [tintProject, setTintProject] = useState<Project | null>(null); // colours of the project we are travelling to
  const [lb, setLb] = useState<number | null>(null); // open lightbox picture
  const wrapRef = useRef<HTMLDivElement>(null);
  const morphRef = useRef<HTMLDivElement>(null);
  const infoPanelRef = useRef<HTMLDivElement>(null);
  const lastId = useRef(project.id);
  const [sheet, setSheet] = useState(false);
  const [sheetRun, setSheetRun] = useState(false); // mobile: info texts resolve the first time the sheet opens
  const [dark, setDark] = useState(false);
  const busy = useRef(false);
  const startShade = useRef(geo.shade).current;
  const [panel, setPanel] = useState<PanelRect | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLDivElement>(null);
  const nextTextRef = useRef<HTMLDivElement>(null);
  const nextImgRef = useRef<HTMLDivElement>(null);
  const galRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tintTimer = useRef(0);
  const onNextRef = useRef(onNext);
  onNextRef.current = onNext;
  const lbRef = useRef<number | null>(null);
  lbRef.current = lb;

  useEffect(() => {
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => {
        setShown(true);
        setTextShown(true);
      });
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      clearTimeout(tintTimer.current);
    };
  }, []);

  useEffect(() => {
    if (sheet) setSheetRun(true);
  }, [sheet]);

  /* theme: follow whatever the clock panel is doing */
  useLayoutEffect(() => {
    const clock = document.querySelector(".rc-panel:not(.rc-fs)");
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

  /* info panel rectangle: left + width = clock panel, top + height = work panel (so heights always match) */
  useLayoutEffect(() => {
    if (!isDesktop) return;
    const clock = document.querySelector<HTMLElement>(".rc-panel:not(.rc-fs)");
    const work = document.querySelector<HTMLElement>(".work-root");
    const measure = () => {
      if (!work) return setPanel(null);
      const wb = work.getBoundingClientRect();
      const cb = clock?.getBoundingClientRect();
      setPanel({
        l: cb ? cb.left : 0,
        w: cb ? cb.width : (parseFloat(leftWidth) / 100) * window.innerWidth,
        t: wb.top,
        h: wb.height,
        r: (clock && getComputedStyle(clock).borderRadius) || "16px",
      });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    if (work) ro.observe(work);
    if (clock) ro.observe(clock);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
      ro.disconnect();
    };
  }, [isDesktop, leftWidth]);

  const requestClose = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setSheet(false);
    setClosing(true);
    setShown(false);
    setTextShown(false);
    onCloseStart();
    scrollerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(onClose, 1400); // the panel fade-out (200ms delay + 1000ms) must finish before we unmount
  }, [onClose, onCloseStart]);

  /* NEXT: measure the picture block, then mount the growing layer (animated in the effect below) */
  const requestNext = useCallback(() => {
    if (busy.current || lbRef.current !== null) return;
    const wrap = wrapRef.current;
    const box = nextImgRef.current?.parentElement;
    if (!wrap || !box) return;
    busy.current = true;
    const wb = wrap.getBoundingClientRect();
    const r = box.getBoundingClientRect();
    setLeaving(true); // the NEXT word slides up out of its mask
    setTextShown(false); // current texts / cover title sink away
    setSheet(false);
    setMorph({ W: wb.width, H: wb.height, x: r.left - wb.left, y: r.top - wb.top, w: r.width, h: r.height, project: next });
    // the left panel keeps its place and only its colour cross-fades – a moment after the picture starts to grow
    clearTimeout(tintTimer.current);
    tintTimer.current = window.setTimeout(() => setTintProject(next), 380);
  }, [next]);

  /* grow the next picture from its block to the whole panel, then hand over to the new project (we stay mounted) */
  useLayoutEffect(() => {
    const el = morphRef.current;
    if (!morph || !el) return;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onNextRef.current();
    };
    const a = el.animate(
      [
        { left: `${morph.x}px`, top: `${morph.y}px`, width: `${morph.w}px`, height: `${morph.h}px` },
        { left: "0px", top: "0px", width: `${morph.W}px`, height: `${morph.H}px` },
      ],
      { duration: 950, delay: 140, easing: MOVE, fill: "both" },
    );
    a.onfinish = finish;
    const fallback = window.setTimeout(finish, 1700); // e.g. the tab was in the background
    return () => {
      a.cancel();
      clearTimeout(fallback);
    };
  }, [morph]);

  /* the project prop changed (after NEXT): reset the scrollers, drop the growing layer, then reveal the new texts */
  useLayoutEffect(() => {
    if (lastId.current === project.id) return;
    lastId.current = project.id;
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
    if (infoPanelRef.current) infoPanelRef.current.scrollTop = 0;
    setSheetRun(false);
    setTintProject(null);
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => {
        setMorph(null);
        setLeaving(false);
      });
    });
    const t = window.setTimeout(() => {
      setTextShown(true);
      busy.current = false;
    }, 380);
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      clearTimeout(t);
    };
  }, [project.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || lbRef.current !== null) return;
      if (sheet) setSheet(false);
      else requestClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet, requestClose]);

  /* Each detail viewport owns its wheel input and eases independently of the carousel. */
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const parallax = () => {
      const blk = nextRef.current;
      if (!blk) return;
      const p = clamp((el.scrollTop + el.clientHeight - blk.offsetTop) / el.clientHeight, 0, 1);
      if (nextTextRef.current) nextTextRef.current.style.transform = `translate3d(0,${(1 - p) * -100}%,0)`;
      if (nextImgRef.current) nextImgRef.current.style.transform = `translate3d(0,${(1 - p) * 22}%,0)`;
    };
    parallax();
    el.addEventListener("scroll", parallax, { passive: true });

    const wheelViewports = [el, ...(infoPanelRef.current ? [infoPanelRef.current] : [])];
    const detachWheel = wheelViewports.map((viewport) => {
      let target = viewport.scrollTop;
      let current = target;
      let running = false;
      let raf = 0;
      let last = 0;

      const tick = (now: number) => {
        const dt = Math.min(0.05, (now - (last || now)) / 1000);
        last = now;
        current += (target - current) * (1 - Math.exp(-dt * 7.5));
        if (Math.abs(target - current) < 0.4) {
          current = target;
          running = false;
        }
        viewport.scrollTop = current;
        if (running) raf = requestAnimationFrame(tick);
      };

      const onWheel = (event: WheelEvent) => {
        event.stopPropagation();
        const rawDelta = event.deltaY || (event.shiftKey ? event.deltaX : 0);
        if (!rawDelta) return;
        const delta = event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? rawDelta * 40
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? rawDelta * viewport.clientHeight
            : rawDelta;
        const max = viewport.scrollHeight - viewport.clientHeight;
        if (max <= 0) return;
        event.preventDefault();
        if (!running) {
          current = viewport.scrollTop;
          target = current;
        }
        target = clamp(target + delta, 0, max);
        if (!running && Math.abs(target - current) > 0.4) {
          running = true;
          last = 0;
          raf = requestAnimationFrame(tick);
        }
      };

      viewport.addEventListener("wheel", onWheel, { passive: false });
      return () => {
        viewport.removeEventListener("wheel", onWheel);
        cancelAnimationFrame(raf);
      };
    });
    return () => {
      el.removeEventListener("scroll", parallax);
      detachWheel.forEach((detach) => detach());
    };
  }, [isDesktop]);

  /* lightbox helpers */
  const getSource = useCallback((i: number) => galRefs.current[i] ?? null, []);
  const getBox = useCallback((): Box => {
    const work = document.querySelector<HTMLElement>(".work-root");
    const wb = work?.getBoundingClientRect();
    let l = wb ? wb.left : 0;
    const r = wb ? wb.right : window.innerWidth;
    if (isDesktop) {
      const clock = document.querySelector<HTMLElement>(".rc-panel:not(.rc-fs)");
      if (clock) l = Math.min(l, clock.getBoundingClientRect().left);
    }
    return { l, t: wb ? wb.top : 0, w: r - l, h: wb ? wb.height : window.innerHeight };
  }, [isDesktop]);
  const closeLightbox = useCallback(() => setLb(null), []);

  /* while travelling to the next project the panel already wears its colours */
  const pal = Palette(tintProject ?? project, dark);
  // While CLOSING the characters must stay "on": the wrapper's single opacity fade hides them. Switching `run` off would
  // start hundreds of per-character transitions at the very moment the exit begins (that was the stutter).
  const infoRun = isDesktop ? textShown || closing : sheetRun;

  const infoContent = (
    <div style={{ color: pal.fg }}>
      <section style={{ marginBottom: 25 }}>
        <Label color={pal.mute} run={infoRun} delay={0}>INFO</Label>
        <p style={{ margin: "8px 0 6px", fontSize: 16, lineHeight: 1.35, fontWeight: 600 }}><ScrambleText text={project.hook} run={infoRun} delay={100} duration={600} /></p>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: pal.mute }}><ScrambleText text={project.description} run={infoRun} delay={220} duration={900} /></p>
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px 20px", padding: "16px 0", borderTop: `1px solid ${pal.line}`, borderBottom: `1px solid ${pal.line}`, marginBottom: 22 }}>
        <section><Label color={pal.mute} run={infoRun} delay={100}>YEAR</Label><p style={infoValue}><ScrambleText text={project.year} run={infoRun} delay={220} duration={420} /></p></section>
        <section><Label color={pal.mute} run={infoRun} delay={160}>CATEGORY</Label><p style={infoValue}><ScrambleText text={project.category} run={infoRun} delay={280} duration={520} /></p></section>
        <section style={{ gridColumn: "1 / -1" }}><Label color={pal.mute} run={infoRun} delay={220}>ROLE</Label><p style={infoValue}><ScrambleText text={project.role} run={infoRun} delay={340} duration={700} /></p></section>
      </div>

      <section style={{ marginBottom: 22 }}>
        <Label color={pal.mute} run={infoRun} delay={240}>KEY HIGHLIGHTS</Label>
        <ul style={{ margin: "10px 0 0", paddingLeft: 18, display: "grid", gap: 8 }}>
          {project.highlights.map((highlight, i) => <li key={highlight} style={{ fontSize: 12, lineHeight: 1.5 }}><ScrambleText text={highlight} run={infoRun} delay={320 + i * 70} duration={700} /></li>)}
        </ul>
      </section>

      <section style={{ marginBottom: 22 }}>
        <Label color={pal.mute} run={infoRun} delay={300}>TECH STACK</Label>
        <p style={{ ...infoValue, lineHeight: 1.55 }}><ScrambleText text={project.techStack.join(" · ")} run={infoRun} delay={380} duration={750} /></p>
      </section>

      <section style={{ marginBottom: 22 }}>
        <Label color={pal.mute} run={infoRun} delay={360}>TAGS</Label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 9 }}>
          {project.tags.map((tag, i) => <span key={tag} style={{ background: pal.fg, color: pal.bg, border: `1px solid ${pal.fg}`, borderRadius: 999, padding: "4px 9px", fontSize: 10, lineHeight: 1.2, transition: `background-color 900ms ${SMOOTH}, color 900ms ${SMOOTH}, border-color 900ms ${SMOOTH}` }}><ScrambleText text={tag} run={infoRun} delay={420 + i * 35} duration={360} /></span>)}
        </div>
      </section>

      <section style={{ paddingTop: 14, borderTop: `1px solid ${pal.line}`, marginBottom: 8 }}>
        <Label color={pal.mute} run={infoRun} delay={420}>LINKS</Label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
          {project.links.length ? project.links.map((link) => link.href ? (
            <a key={link.label} href={link.href} target="_blank" rel="noreferrer" style={{ color: pal.fg, textDecoration: "none", fontSize: 12 }}><RollText>{link.label}</RollText> <span aria-hidden="true">↗</span></a>
          ) : (
            <span key={link.label} style={{ color: pal.mute, fontSize: 12 }}><ScrambleText text={link.label} run={infoRun} delay={500} duration={420} /></span>
          )) : <span style={{ fontSize: 12, color: pal.mute }}>No public links</span>}
        </div>
      </section>
    </div>
  );

  /* ───────── desktop info panel: cross-fades in over the clock half ───────── */
  const leftPanel =
    isDesktop && typeof document !== "undefined"
      ? createPortal(
          <div
            data-work-portal
            data-detail-viewport
            ref={infoPanelRef}
            className="fixed z-[44] overflow-hidden"
            style={{
              ...(panel
                ? { left: panel.l, top: panel.t, width: panel.w, height: panel.h, borderRadius: panel.r }
                : { left: 0, top: 0, bottom: 0, width: leftWidth, borderRadius: 16 }),
              backgroundColor: pal.bg,
              color: pal.fg,
              // (no clip-path here: the border-radius already rounds the corners, and a clip-path forces a mask
              //  layer that makes the opacity fade stutter over the live clock)
              opacity: shown ? 1 : 0,
              willChange: "opacity",
              // entry: a beat after the picture starts easing.  exit: the TEXT goes first (see below), then the empty panel
              // dissolves slowly on a sine curve, revealing the clock.
              transition: shown
                ? `opacity 1100ms ${FADE} 120ms, background-color 900ms ${FADE}, color 900ms ${FADE}`
                : `opacity 1000ms ${FADE_OUT} 200ms, background-color 900ms ${FADE}, color 900ms ${FADE}`,
              pointerEvents: shown ? "auto" : "none",
              overflowY: "auto",
              padding: "120px clamp(24px, 3.4vw, 52px) 32px",
              boxSizing: "border-box",
            }}
          >
            <h1
              className="m-0 mb-8 font-semibold"
              style={{ fontSize: "clamp(38px,3.5vw,66px)", lineHeight: 0.98, letterSpacing: "-0.045em" }}
            >
              <Rise show={textShown} delay={leaving ? 0 : 420}>
                <ScrambleText text={project.title} run={textShown || closing} delay={leaving ? 0 : 420} duration={700} />
              </Rise>
            </h1>
            <div
              style={{
                opacity: textShown ? 1 : 0,
                willChange: "opacity",
                transition: `opacity ${textShown ? 800 : 550}ms ${textShown ? FADE : SMOOTH} ${textShown ? 380 : 0}ms`,
              }}
            >
              {infoContent}
            </div>
          </div>,
          document.body,
        )
      : null;

  const blocks = useMeasuredGallery(project.gallery, project.id);
  const rows = useMemo(() => buildRows(blocks, isDesktop), [blocks, isDesktop]);

  /* fetch + decode this project's pictures right away (and free them when it closes / the next project takes over) */
  useEffect(() => holdProject(project.gallery), [project.gallery]);

  return (
    <>
      {leftPanel}
      <div ref={wrapRef} className="absolute inset-0 z-30" style={{ pointerEvents: closing || leaving ? "none" : "auto" }}>
        <div
          ref={scrollerRef}
          data-scroller
          data-detail-viewport
          className="detail-scroll absolute inset-0 overflow-y-auto overflow-x-hidden"
          style={
            {
              background: "#1b1b1b",
              containerType: "size",
              overscrollBehavior: "contain",
              touchAction: "pan-y",
              WebkitOverflowScrolling: "touch",
              display: "flex",
              flexDirection: "column",
            } as React.CSSProperties
          }
        >
          <Hero project={project} geo={geo} shown={shown} closing={closing} startShade={startShade} isDesktop={isDesktop} textShown={textShown} />

          {/* pictures only – on phones the details live behind the "i" button.
              Padding around + gap between, rounded, each at its own true ratio (never cropped to a fixed size). */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: GAP,
              padding: GAP,
              flex: "none",
            }}
          >
            <Gallery
              key={project.id}
              keyPrefix={project.id}
              rows={rows}
              desktop={isDesktop}
              scrollerRef={scrollerRef}
              onOpen={setLb}
              setRef={(i, el) => {
                galRefs.current[i] = el;
              }}
            />
          </div>

          {/* NEXT */}
          <div
            ref={nextRef}
            className="relative overflow-hidden"
            style={{
              flex: "none",
              // mobile: the block is at least one screen tall (+ extra room under the title), so the scroller can
              // reach the point where the NEXT parallax has finished and the word is fully visible
              minHeight: "100cqh",
              background: "#1b1b1b",
              color: "#f4ece6",
              padding: isDesktop ? "0 0 8cqh" : "0 0 120px",
            }}
          >
            <div style={{ overflow: "hidden", textAlign: "center", paddingTop: "3cqh" }}>
              <div style={{ transform: leaving ? "translate3d(0,-118%,0)" : "translate3d(0,0,0)", transition: `transform ${leaving ? 650 : 0}ms ${EASE}` }}>
                <div
                  ref={nextTextRef}
                  style={{
                    fontWeight: 600,
                    lineHeight: 0.82,
                    letterSpacing: "-0.055em",
                    fontSize: isDesktop ? "min(24cqw,34cqh)" : "31cqw",
                    willChange: "transform",
                  }}
                >
                  NEXT
                </div>
              </div>
            </div>
            <button
              type="button"
              data-cursor="SEE DETAILS"
              onClick={requestNext}
              className="mx-auto block text-left"
              style={{ width: isDesktop ? "46cqw" : "78cqw", marginTop: isDesktop ? "4cqh" : 22, background: "none", border: 0, color: "inherit", padding: 0 }}
            >
              <div style={{ overflow: "hidden" }}>
                <div ref={nextImgRef} className="work-responsive-cover" style={{ ...coverImageVars(next), aspectRatio: "1.35", backgroundSize: "cover", backgroundPosition: "center", willChange: "transform" }} />
              </div>
              <div
                className="flex justify-between"
                style={{ marginTop: 10, fontFamily: MONO, fontSize: 10, letterSpacing: "0.06em", color: "rgba(244,236,230,.55)" }}
              >
                <span>{previewYear(next.year)}</span>
                <span>NEXT PROJECT</span>
                <span>{next.category.toUpperCase()}</span>
              </div>
              <div style={{ marginTop: 14, fontSize: isDesktop ? 28 : 22, fontWeight: 600, letterSpacing: "-0.03em" }}>{next.title}</div>
            </button>
          </div>
        </div>

        {/* NEXT: the next picture grows out of its block to the whole panel.
            It MUST carry `work-responsive-cover` – that class is what turns the --work-cover-* variables into a
            background-image (without it this layer is transparent and nothing visibly grows). */}
        {morph && (
          <div
            ref={morphRef}
            className="work-responsive-cover pointer-events-none absolute"
            style={{
              ...coverImageVars(morph.project),
              zIndex: 25,
              left: morph.x,
              top: morph.y,
              width: morph.w,
              height: morph.h,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          />
        )}

        {/* desktop close */}
        {isDesktop && (
          <button
            type="button"
            aria-label="Close project"
            onClick={requestClose}
            data-cursor=""
            className="absolute bottom-[14px] right-[14px] z-40 flex h-[34px] w-[34px] items-center justify-center"
            style={{
              background: "#000",
              border: 0,
              borderRadius: 7,
              opacity: shown && !leaving ? 1 : 0,
              transition: `opacity 500ms ease ${shown && !leaving ? 700 : 0}ms`,
            }}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="#fff" strokeWidth="1.4">
              <path d="M1 1l10 10M11 1L1 11" />
            </svg>
          </button>
        )}

        {/* mobile: INFO (left) + CLOSE (right) + sheet */}
        {!isDesktop && (
          <>
            <button
              type="button"
              aria-label="Project info"
              onClick={() => setSheet(true)}
              className="absolute bottom-[14px] left-[14px] z-40 flex h-[42px] w-[42px] items-center justify-center"
              style={{
                ...mobileBtn,
                opacity: shown && !sheet && !leaving ? 1 : 0,
                pointerEvents: shown && !sheet && !leaving ? "auto" : "none",
                transition: "opacity 400ms ease",
              }}
            >
              <span style={{ fontFamily: MONO, fontSize: 17, fontWeight: 700, lineHeight: 1 }}>i</span>
            </button>
            <button
              type="button"
              aria-label="Close project"
              onClick={requestClose}
              className="absolute bottom-[14px] right-[14px] z-40 flex h-[42px] w-[42px] items-center justify-center"
              style={{
                ...mobileBtn,
                opacity: shown && !sheet && !leaving ? 1 : 0,
                pointerEvents: shown && !sheet && !leaving ? "auto" : "none",
                transition: `opacity ${shown ? 500 : 300}ms ease ${shown && !sheet && !leaving ? 600 : 0}ms`,
              }}
            >
              <svg width="14" height="14" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M1 1l10 10M11 1L1 11" />
              </svg>
            </button>
            <div
              className="absolute inset-x-[16px] bottom-0 z-50 overflow-y-auto"
              style={{
                maxHeight: "66%",
                background: pal.bg,
                color: pal.fg,
                borderRadius: "10px 10px 0 0",
                padding: "18px 22px 28px",
                transform: sheet ? "translateY(0)" : "translateY(104%)",
                transition: `transform 650ms ${EASE}`,
              }}
            >
              <button
                type="button"
                onClick={() => setSheet(false)}
                className="ml-auto block"
                style={{ background: "none", border: 0, color: "inherit", fontFamily: MONO, fontSize: 13, letterSpacing: "0.06em", padding: "2px 0 26px" }}
              >
                × CLOSE
              </button>
              {infoContent}
            </div>
          </>
        )}
      </div>

      {lb !== null && typeof document !== "undefined" && (
        <Lightbox blocks={blocks} startIndex={lb} isDesktop={isDesktop} getBox={getBox} getSource={getSource} onClose={closeLightbox} />
      )}
    </>
  );
}

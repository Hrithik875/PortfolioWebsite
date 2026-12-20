"use client";

import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { ACCENT, coverImageVars, previewYear, PROJECTS, type Project } from "./Projects";
import ProjectDetail, { type CoverGeo } from "./ProjectDetail";
import IdeasPanel from "./IdeasPanel";

/**
 * WorkSection — the "Work" panel (right side on desktop, full screen on phones / tablets).
 *
 *  INTRO   covers pop onto a tiny SPIRAL stack (first project lands on top) → hold → spread into a column →
 *          the first one grows into a card (bright) → it opens to full-bleed while a dark veil fades IN
 *          progressively → the titles / ruler / index rise in.
 *  SCROLL  wheel input is ACCUMULATED: one notch = one project, a fast burst = many projects. A critically
 *          damped spring drives every card, the active full-bleed card first folds back into a bright card,
 *          the next one slides in, then (after it rests) opens again.
 *  IMAGE   every cover is ONE W×H "cover" picture that is never resized while the card grows – the card is just a
 *          clip window that reveals more of it. It only does a short zoom-in/settle bump when it opens.
 *  RULER   a fixed lattice of ticks (TICKS_PER_PROJECT per project). Ticks are short, the one(s) near the centre
 *          grow wider (magnifier) and thicker; the lattice moves with the scroll position.
 *  ROLL    index + year roll like an odometer when the active project changes.
 *  VEIL    once the first cover has opened, the dark veil NEVER lifts while browsing (scroll, rest, fold-back).
 *          It only lifts when a project is opened (detail view) and returns when it is closed.
 *  OPEN    veil lifts + picture eases out of its zoom + titles sink away; info panel cross-fades in.
 *          CLOSE reverses. The cover stays full-bleed the whole time (no fold-back / re-open bounce).
 *
 * Each card = a small clip window (position via translate3d, size via width/height, all four edges snapped to whole
 * device pixels so they never shimmer) holding ONE full-size picture layer that is moved / scaled with transforms.
 * No per-card grain / blend layers → no repaint cost while animating.
 */

const DESKTOP_MIN_WIDTH = 1009; // keep in sync with the navbar / ClockOverlay

/* intro timeline (ms after mount) */
const T_POP = 110; // gap between covers appearing in the flip-through
const T_SPREAD0 = 1500; // stack → column
const T_SPREAD = 700;
const T_GROW0 = 2000; // column → active card grows
const T_GROW = 1000;
const T_INPUT = 3000; // input unlocks
const T_IDLE_OK = 3150; // first full-bleed allowed

const REST_SHADE = 0.46; // dark veil on the active full-bleed cover
const ZOOM_REST = 1.06; // picture zoom at rest (the detail hero eases it out to 1)
const ZOOM_BUMP = 0.075; // extra zoom that peaks mid-way while a card opens / closes (the "bounce")

/* ruler */
const TICKS_PER_PROJECT = 4; // 3 small ticks sit between two "title" positions
const SCROLL_PER_ITEM_MOUSE = 90; // wheel px that equal one project (notched mouse wheel)
const SCROLL_PER_ITEM_PAD = 260; // same for small, smooth trackpad deltas
const MAX_AHEAD = 7; // the target can never run further than this many projects ahead of the picture

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const wrap = (x: number, n: number) => ((((x + n / 2) % n) + n) % n) - n / 2;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const smooth = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
const interp = (arr: number[], a: number) => {
  const m = arr.length - 1;
  const c = clamp(a, 0, m);
  const i = Math.min(Math.floor(c), m - 1);
  return lerp(arr[i], arr[i + 1], c - i);
};

const MONO = 'var(--font-mono, ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace)';

function useIsDesktop() {
  const [v, setV] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${DESKTOP_MIN_WIDTH}px)`);
    const f = () => setV(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return v;
}

/* ───────────────────────── odometer-style roll ───────────────────────── */

const ROLL_LH = 16; // px, line height of one rolled character
const ROLL_MS = 560;
const ROLL_STAGGER = 40;

/**
 * Rolls EVERY character on each change (so "01" → "02" rolls both digits together, a year rolls all 4).
 * Each character keeps its own strip of lines. If a new value arrives while a roll is still running (fast
 * scrolling) the new line is chained onto the running strip from its current position, so the motion never
 * restarts or jumps – it just keeps rolling.
 */
type Cell = { el: HTMLSpanElement; strip: HTMLSpanElement; lines: string[]; dir: number; anim: Animation | null; cur: string };

const mkLine = (s: string) => {
  const d = document.createElement("span");
  d.textContent = s === " " || s === "" ? "\u00a0" : s;
  d.style.cssText = `display:block;height:${ROLL_LH}px;line-height:${ROLL_LH}px;`;
  return d;
};
const readTy = (el: HTMLElement) => {
  const t = getComputedStyle(el).transform;
  return !t || t === "none" ? 0 : new DOMMatrixReadOnly(t).m42;
};

function Roll({ value, dir }: { value: string; dir: number }) {
  const host = useRef<HTMLSpanElement>(null);
  const cells = useRef<Cell[]>([]);
  const prev = useRef<string | null>(null);

  useLayoutEffect(() => {
    const host_ = host.current;
    if (!host_) return;
    const first = prev.current === null;
    prev.current = value;
    const len = Math.max(cells.current.length, value.length);
    while (cells.current.length < len) {
      const el = document.createElement("span");
      el.style.cssText = `display:block;height:${ROLL_LH}px;overflow:hidden;`;
      const strip = document.createElement("span");
      strip.style.cssText = "display:block;will-change:transform;";
      strip.appendChild(mkLine(""));
      el.appendChild(strip);
      host_.appendChild(el);
      cells.current.push({ el, strip, lines: [""], dir: 1, anim: null, cur: "" });
    }
    for (let i = 0; i < len; i++) {
      const c = cells.current[i];
      const to = value[i] ?? "";
      if (first) {
        c.strip.replaceChildren(mkLine(to));
        c.lines = [to];
        c.cur = to;
        continue;
      }
      const d = dir >= 0 ? 1 : -1;
      const running = c.anim && c.anim.playState !== "finished" && c.anim.playState !== "idle";
      let y0: number;
      let y1: number;
      if (running && c.dir === d) {
        const ty = readTy(c.strip);
        c.anim!.cancel();
        if (d > 0) {
          c.lines.push(to);
          c.strip.appendChild(mkLine(to));
          y0 = ty;
          y1 = -(c.lines.length - 1) * ROLL_LH;
        } else {
          c.lines.unshift(to);
          c.strip.prepend(mkLine(to));
          y0 = ty - ROLL_LH;
          y1 = 0;
        }
      } else {
        c.anim?.cancel();
        const from = c.cur;
        c.lines = d > 0 ? [from, to] : [to, from];
        c.strip.replaceChildren(...c.lines.map(mkLine));
        y0 = d > 0 ? 0 : -ROLL_LH;
        y1 = d > 0 ? -ROLL_LH : 0;
      }
      c.dir = d;
      c.cur = to;
      const anim = c.strip.animate(
        [{ transform: `translate3d(0,${y0}px,0)` }, { transform: `translate3d(0,${y1}px,0)` }],
        { duration: ROLL_MS, delay: running ? 0 : i * ROLL_STAGGER, easing: "cubic-bezier(.3,.9,.2,1)", fill: "forwards" },
      );
      c.anim = anim;
      anim.onfinish = () => {
        if (c.anim !== anim) return;
        c.strip.replaceChildren(mkLine(c.cur));
        c.lines = [c.cur];
        anim.cancel();
        c.anim = null;
      };
    }
  }, [value, dir]);

  return <span ref={host} aria-label={value} style={{ display: "inline-flex", height: ROLL_LH, overflow: "hidden" }} />;
}

type ReadoutHandle = { set: (i: number, dir: number) => void };

/** index (left edge) + year (right edge). Holds its own state so the render loop never re-renders WorkSection. */
const Readout = forwardRef<ReadoutHandle, { years: string[]; edgeStyle: React.CSSProperties }>(function Readout({ years, edgeStyle }, ref) {
  const [st, setSt] = useState({ i: 0, dir: 1 });
  useImperativeHandle(ref, () => ({ set: (i, dir) => setSt({ i, dir }) }), []);
  return (
    <>
      <span style={{ ...edgeStyle, left: "var(--edge)" }}>
        <Roll value={String(st.i + 1).padStart(2, "0")} dir={st.dir} />
      </span>
      <span style={{ ...edgeStyle, right: "var(--edge)" }}>
        <Roll value={years[st.i] ?? ""} dir={st.dir} />
      </span>
    </>
  );
});

/* ───────────────────────── component ───────────────────────── */

type Motion = {
  pos: number;
  vel: number;
  target: number;
  expand: number;
  expandVel: number;
  expandTarget: number;
  arrivedAt: number;
  idleAt: number;
  dragging: boolean;
  t0: number;
  lastWheel: number;
  acc: number;
  listVis: number;
  vf: number;
  veilMax: number;
  listShown: boolean;
  uiHidden: boolean;
  pendingOpen: number | null;
};

export default function WorkSection({
  projects = PROJECTS,
  leftPanelWidth = "41%",
  enableKeys = true,
}: {
  projects?: Project[];
  /** width of the (clock) half on desktop – used only as a fallback by the detail panel */
  leftPanelWidth?: string;
  enableKeys?: boolean;
}) {
  const n = projects.length;
  const isDesktop = useIsDesktop();
  const desktopRef = useRef(isDesktop);
  desktopRef.current = isDesktop;

  const rootRef = useRef<HTMLDivElement>(null);
  const cardEls = useRef<(HTMLDivElement | null)[]>([]);
  const winEls = useRef<(HTMLDivElement | null)[]>([]);
  const innerEls = useRef<(HTMLDivElement | null)[]>([]);
  const shadeEls = useRef<(HTMLDivElement | null)[]>([]);
  const leftRows = useRef<(HTMLDivElement | null)[]>([]);
  const rightRows = useRef<(HTMLDivElement | null)[]>([]);
  const tickEls = useRef<(HTMLDivElement | null)[]>([]);
  const readoutRef = useRef<ReadoutHandle>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const labelWrapRef = useRef<HTMLSpanElement>(null);
  const labelA = useRef<HTMLSpanElement>(null);
  const labelB = useRef<HTMLSpanElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const openRef = useRef<number | null>(null);
  openRef.current = openIndex;

  const S = useRef<Motion>({
    pos: 0,
    vel: 0,
    target: 0,
    expand: 0,
    expandVel: 0,
    expandTarget: 0,
    arrivedAt: 0,
    idleAt: 0,
    dragging: false,
    t0: 0,
    lastWheel: 0,
    acc: 0,
    listVis: 0,
    vf: 1,
    veilMax: 0,
    listShown: false,
    uiHidden: false,
    pendingOpen: null,
  }).current;
  const D = useRef<number[]>([]).current; // current wrapped offset of every card
  const geo = useRef<CoverGeo>({ shade: REST_SHADE, zoom: ZOOM_REST, rest: REST_SHADE }).current;
  const C = useRef({ x: 0, y: 0, cx: 0, cy: 0, inside: false, label: "", shown: "\u0000", fresh: true }).current;

  const syncTo = useCallback(
    (i: number) => {
      const d = wrap(i - S.pos, n);
      S.target = S.pos + d;
      S.pos = S.target;
      S.vel = 0;
      S.idleAt = performance.now();
      S.arrivedAt = S.idleAt - 1000; // already at rest → the cover stays open (no fold-back + re-open)
    },
    [S, n],
  );

  /** open only once the cover is full-bleed, so the picture never "compresses" on the way in */
  const openProject = useCallback(
    (i: number) => {
      if (S.pendingOpen !== null || openRef.current !== null) return;
      S.pendingOpen = i;
    },
    [S],
  );
  const closeProject = useCallback(() => setOpenIndex(null), []);
  const closeStarted = useCallback(() => {
    S.uiHidden = false; // titles + veil come back while the detail fades out
  }, [S]);
  const nextProject = useCallback(() => {
    const nx = (((openRef.current ?? 0) + 1) % n + n) % n;
    syncTo(nx);
    setOpenIndex(nx);
  }, [n, syncTo]);

  /* ───────────────────────── render loop ───────────────────────── */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let W = root.clientWidth;
    let H = root.clientHeight;
    const ro = new ResizeObserver(() => {
      W = root.clientWidth;
      H = root.clientHeight;
    });
    ro.observe(root);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    S.t0 = performance.now() + 250; // tiny head-start so the clock can rise first
    S.idleAt = S.t0;
    S.arrivedAt = S.t0;
    let last = performance.now();
    let raf = 0;
    let frameNo = 0;
    let shownIdx = -1;
    let cursorCard = -1;
    let boxW = -1;
    let boxH = -1;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      frameNo++;
      const desk = desktopRef.current;
      const opened = openRef.current !== null;
      const t = reduce ? 1e6 : now - S.t0;
      if (t < 0 || !W || !H) return;

      /* SNAP GUARANTEE: unless a pointer drag is in progress the target is ALWAYS a whole project, so the spring
         can only ever come to rest with exactly one card centred (whatever the scroll speed / input device). */
      if (!S.dragging && S.target !== Math.round(S.target)) S.target = Math.round(S.target);

      /* position: critically-damped spring. Far targets (fast scrolling) simply travel faster. */
      {
        const w = 8;
        let rem = dt;
        while (rem > 0) {
          const h = Math.min(rem, 1 / 120);
          S.vel += (-2 * w * S.vel - w * w * (S.pos - S.target)) * h;
          S.pos += S.vel * h;
          rem -= h;
        }
        if (Math.abs(S.pos - S.target) < 8e-4 && Math.abs(S.vel) < 4e-3) {
          S.pos = S.target;
          S.vel = 0;
        }
      }
      const arrived = !S.dragging && Math.abs(S.pos - S.target) < 0.004 && Math.abs(S.vel) < 0.03;
      if (!arrived) S.arrivedAt = now;

      /* expand (card ⇄ full-bleed): folds back fast, opens a moment after the cards come to rest */
      const settled = arrived && now - S.arrivedAt > 420 && t > T_IDLE_OK;
      S.expandTarget = opened || S.pendingOpen !== null || settled ? 1 : 0;
      {
        const w = S.expandTarget ? 5.6 : 11;
        let rem = dt;
        while (rem > 0) {
          const h = Math.min(rem, 1 / 120);
          S.expandVel += (-2 * w * S.expandVel - w * w * (S.expand - S.expandTarget)) * h;
          S.expand += S.expandVel * h;
          rem -= h;
        }
        S.expand = clamp(S.expand, 0, 1);
        if (Math.abs(S.expand - S.expandTarget) < 5e-4 && Math.abs(S.expandVel) < 1e-3) {
          S.expand = S.expandTarget;
          S.expandVel = 0;
        }
      }
      if (S.pendingOpen !== null && S.expand > 0.985) {
        const i = S.pendingOpen;
        S.pendingOpen = null;
        S.uiHidden = true;
        setOpenIndex(i);
      }

      /* titles rise in once the first cover has opened; they leave / return with the detail */
      if (t > T_IDLE_OK && S.expand > 0.9) S.listShown = true;
      const listTarget = S.listShown && !S.uiHidden ? 1 : 0;
      {
        // timed tween: rise in over ~1s, sink away over ~0.5s (the per-row easing is applied below)
        const step = dt / (listTarget ? 1.05 : 0.5);
        S.listVis = listTarget > S.listVis ? Math.min(listTarget, S.listVis + step) : Math.max(listTarget, S.listVis - step);
      }
      const lv = S.listVis;
      /* dark veil: follows the opening of the card (see below); only switched off while a project is open */
      const vTarget = S.uiHidden ? 0 : 1;
      S.vf += (vTarget - S.vf) * (1 - Math.exp(-dt * (vTarget ? 5 : 11)));
      if (Math.abs(vTarget - S.vf) < 0.001) S.vf = vTarget;

      /* geometry */
      const cardH0 = desk ? Math.min(H * 0.83, (W * 0.66) / 0.9) : (W * 0.8) / 0.9;
      const cardW0 = cardH0 * 0.9;
      const sc = desk ? [1, 0.28, 0.2, 0.2] : [1, 0.54, 0.38, 0.38];
      const yy = desk ? [0, 0.58 * H, 0.78 * H, 0.9 * H] : [0, 0.365 * H, 0.54 * H, 0.66 * H];
      const sSmall = desk ? 0.17 : 0.22; // size of the tiny stack / column
      const spacing = cardH0 * sSmall * 1.28;
      const spread = easeInOut(clamp((t - T_SPREAD0) / T_SPREAD, 0, 1));
      const grow = easeInOut(clamp((t - T_GROW0) / T_GROW, 0, 1));
      geo.zoom = ZOOM_REST;
      geo.rest = REST_SHADE;
      /* snap card edges to whole DEVICE pixels (see the window block below) */
      const dpr = window.devicePixelRatio || 1;
      const snap = (v: number) => Math.round(v * dpr) / dpr;

      if (boxW !== W || boxH !== H) {
        boxW = W;
        boxH = H;
        for (const el of innerEls.current) {
          if (el) {
            el.style.width = `${W}px`;
            el.style.height = `${H}px`;
          }
        }
      }

      /* the veil appears while the FIRST cover opens and then never lifts while browsing */
      S.veilMax = Math.max(S.veilMax, smooth((S.expand - 0.28) / 0.72));
      let activeShade = 0;
      for (let i = 0; i < n; i++) {
        const el = cardEls.current[i];
        if (!el) continue;
        const d = wrap(i - S.pos, n);
        D[i] = d;
        const a = Math.abs(d);
        const rank = (i - 1 + n) % n; // covers pop in 1,2,…,n-1 then 0 (active) lands on top
        const app = clamp((t - rank * T_POP) / 240, 0, 1);

        /* scale of the whole card (picture + window together) */
        const s = lerp(sSmall, interp(sc, a), grow) * lerp(0.8, 1, easeOut(app));

        /* tiny stack: a spiral, the last cover to land (project 1) sits in the middle on top */
        const k = n - 1 - rank;
        const ang = k * 0.95 - 0.5;
        const rad = k * (desk ? 4.6 : 3.2);
        const stackDx = Math.cos(ang) * rad;
        const stackDy = Math.sin(ang) * rad * 1.15;

        const colY = Math.sign(d) * Math.min(a, 3) * spacing;
        const finY = Math.sign(d) * interp(yy, a);
        let cy = H / 2 + lerp(stackDy, lerp(colY, finY, grow), spread);
        const dx = lerp(stackDx, 0, spread);

        /* opening: the clip window grows from the card to the whole panel – the picture does NOT change size */
        const e = S.expand * clamp(1 - a, 0, 1);
        const lw = lerp(cardW0, W, e);
        const lh = lerp(cardH0, H, e);
        const ls = lerp(s, 1, e);
        cy = lerp(cy, H / 2, e);

        /* The clip window is a plain, UN-transformed box whose four edges are rounded to whole device pixels.
           (Before, the edge came from an overflow:hidden box that was scaled by TWO nested transforms; its
           clip landed on a different sub-pixel fraction on every side, every frame → the anti-aliased edge
           shimmered / "vibrated" while the card zoomed.) The picture is positioned + scaled separately, with
           the un-rounded centre, so its motion stays perfectly smooth. */
        const cxS = W / 2 + dx; // on-screen centre of the card
        const swS = lw * ls; // on-screen size of the window
        const shS = lh * ls;
        const wl = snap(cxS - swS / 2);
        const wt = snap(cy - shS / 2);
        const ww = snap(cxS + swS / 2) - wl;
        const wh = snap(cy + shS / 2) - wt;
        const win = winEls.current[i];
        if (win) {
          win.style.transform = `translate3d(${wl}px,${wt}px,0)`;
          win.style.width = `${ww}px`;
          win.style.height = `${wh}px`;
        }
        const op = app * lerp(1, clamp(2.8 - a, 0, 1), spread);
        el.style.opacity = op.toFixed(3);
        el.style.visibility = op < 0.01 ? "hidden" : "visible";
        // stay BELOW the detail (z-30) and the title list (z-35)
        el.style.zIndex = String(spread < 0.05 ? rank : 20 - Math.round(a * 2));

        /* the picture: constant size, only a short zoom-in/settle while the window opens or closes */
        const inner = innerEls.current[i];
        if (inner) {
          const z = ZOOM_REST * (1 + ZOOM_BUMP * Math.sin(Math.PI * e));
          // centre of the picture inside the window (un-rounded) + one uniform scale = card scale × zoom
          const px = cxS - wl - W / 2;
          const py = cy - wt - H / 2;
          inner.style.transform = `translate3d(${px.toFixed(3)}px,${py.toFixed(3)}px,0) scale(${(z * ls).toFixed(6)})`;
        }
        /* veil: constant on every cover once the intro has opened; only a detail view lifts it (S.vf) */
        const shade = shadeEls.current[i];
        const veil = REST_SHADE * S.vf * S.veilMax;
        if (shade) shade.style.opacity = veil.toFixed(3);
        if (a < 0.5) activeShade = Math.max(activeShade, veil);
      }
      geo.shade = activeShade;

      /* title list: rise in (centre row first), then follow the scroll position */
      const pitch = desk ? 40 : 27;
      const opT = desk ? [1, 0.7, 0, 0] : [1, 0.8, 0.36, 0];
      const scT = desk ? [1, 0.58, 0.42, 0.36] : [1, 0.55, 0.4, 0.34];
      for (let i = 0; i < n; i++) {
        const d = D[i];
        if (d === undefined) continue;
        const a = Math.abs(d);
        const rl = clamp(lv * 1.25 - a * 0.12, 0, 1);
        const y = H / 2 + d * pitch - 14 + (1 - easeOut(rl)) * 30;
        const o = interp(opT, a) * rl;
        const tf = `translate3d(0,${y.toFixed(2)}px,0) scale(${interp(scT, a).toFixed(4)})`;
        for (const el of [leftRows.current[i], rightRows.current[i]]) {
          if (!el) continue;
          el.style.transform = tf;
          el.style.opacity = o.toFixed(3);
          el.style.visibility = o < 0.01 ? "hidden" : "visible";
        }
      }
      if (listRef.current) listRef.current.style.opacity = lv > 0.001 ? "1" : "0";

      /* ruler: fixed lattice of ticks, magnified around the centre */
      {
        const tickPitch = desk ? 12.5 : 9;
        const travel = tickPitch * TICKS_PER_PROJECT; // px the lattice moves per project
        const baseW = desk ? 20 : 14;
        const longW = desk ? 44 : 32;
        const reach = desk ? 26 : 19; // how far from the centre a tick still feels the magnifier
        const total = n * TICKS_PER_PROJECT;
        for (let k = 0; k < total; k++) {
          const el = tickEls.current[k];
          if (!el) continue;
          const d = wrap(k / TICKS_PER_PROJECT - S.pos, n);
          const y = d * travel;
          const f = Math.pow(clamp(1 - Math.abs(y) / reach, 0, 1), 2);
          const wpx = lerp(baseW, longW, f);
          el.style.transform = `translate3d(0,${(y - 1).toFixed(2)}px,0) scale(${(wpx / longW).toFixed(4)},${lerp(0.5, 1, f).toFixed(3)})`;
          el.style.opacity = (lerp(0.58, 1, f) * rlOf(lv)).toFixed(3);
        }
      }

      /* index / year (roll) / cursor target */
      const ai = ((Math.round(S.pos) % n) + n) % n;
      if (ai !== shownIdx) {
        const dirn = shownIdx < 0 ? 1 : Math.sign(wrap(ai - shownIdx, n)) || 1;
        shownIdx = ai;
        readoutRef.current?.set(ai, dirn);
        if (cursorCard >= 0) cardEls.current[cursorCard]?.removeAttribute("data-cursor");
        cursorCard = ai;
        if (t > T_INPUT) cardEls.current[ai]?.setAttribute("data-cursor", "SEE DETAILS");
      } else if (t > T_INPUT && cursorCard >= 0 && !cardEls.current[cursorCard]?.hasAttribute("data-cursor")) {
        cardEls.current[cursorCard]?.setAttribute("data-cursor", "SEE DETAILS");
      }

      /* custom cursor */
      const cur = cursorRef.current;
      if (cur) {
        if (C.fresh && C.inside) {
          C.cx = C.x;
          C.cy = C.y;
          C.fresh = false;
        }
        C.cx += (C.x - C.cx) * (1 - Math.exp(-dt * 24));
        C.cy += (C.y - C.cy) * (1 - Math.exp(-dt * 24));
        cur.style.transform = `translate3d(${C.cx - 9}px,${C.cy - 9}px,0)`;
        cur.style.opacity = C.inside ? "1" : "0";
        if (C.inside && frameNo % 3 === 0) {
          const hit = document.elementFromPoint(C.x, C.y) as HTMLElement | null;
          const tt = hit?.closest<HTMLElement>("[data-cursor]");
          C.label = S.dragging ? "" : (tt?.dataset.cursor ?? "");
        }
        if (C.shown !== C.label) {
          C.shown = C.label;
          const [first, ...rest] = C.label.split(" ");
          if (labelA.current) labelA.current.textContent = first ?? "";
          if (labelB.current) labelB.current.textContent = rest.length ? ` ${rest.join(" ")}` : "";
          if (labelWrapRef.current) labelWrapRef.current.style.opacity = C.label ? "1" : "0";
        }
      }
    };
    const rlOf = (v: number) => clamp(v * 1.4, 0, 1);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [n, projects, S, D, C, geo]);

  /* ───────────────────────── input ───────────────────────── */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const locked = () => openRef.current !== null || S.pendingOpen !== null || performance.now() - S.t0 < T_INPUT;
    const bump = (k: number) => {
      // never let the target run away from what is on screen.
      // Everything is done on WHOLE projects: S.pos is fractional while the spring is moving, so clamping
      // against it directly used to leave the target (and therefore the resting position) between two cards.
      const base = Math.round(S.pos);
      S.target = clamp(Math.round(S.target) + k, base - MAX_AHEAD, base + MAX_AHEAD);
      S.idleAt = performance.now();
    };
    const step = (dir: number) => {
      S.target = Math.round(S.target);
      bump(dir);
    };

    /*
     * Wheel: deltas are ACCUMULATED. A single notch always moves exactly one project; every further notch /
     * fast burst adds more, so quick scrolling flies through many projects (the spring keeps it smooth).
     */
    const onWheel = (e: WheelEvent) => {
      if ((e.target as Element | null)?.closest?.("[data-detail-viewport]")) return;
      if (openRef.current !== null) return; // the detail scroller owns the wheel
      e.preventDefault();
      if (locked()) return;
      const now = performance.now();
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 600 : 1;
      const dy = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * unit;
      const mag = Math.abs(dy);
      if (mag < 0.5) return;
      const fresh = now - S.lastWheel > 170;
      S.lastWheel = now;
      if (fresh) {
        S.acc = 0;
        S.target = Math.round(S.target);
      }
      const per = mag >= 40 || e.deltaMode !== 0 ? SCROLL_PER_ITEM_MOUSE : SCROLL_PER_ITEM_PAD;
      // the first event of a gesture always moves one project, however small the flick
      if (fresh) {
        const d = dy > 0 ? 1 : -1;
        bump(d);
        S.acc = d * 0.15;
        return;
      }
      S.acc += (clamp(dy, -300, 300) / per) * (Math.sign(S.acc) !== 0 && Math.sign(S.acc) !== Math.sign(dy) ? 1.4 : 1);
      const whole = Math.trunc(S.acc);
      if (whole !== 0) {
        S.acc -= whole;
        bump(whole);
      }
    };
    root.addEventListener("wheel", onWheel, { passive: false });

    let sy = 0;
    let st = 0;
    let moved = 0;
    let samples: { t: number; y: number }[] = [];
    const unitPx = () => root.clientHeight * 0.28;

    const tap = (target: EventTarget | null) => {
      const card = (target as HTMLElement | null)?.closest?.<HTMLElement>("[data-card]");
      if (!card) return;
      const i = Number(card.dataset.card);
      const d = Math.round(D[i] ?? 0);
      if (d === 0) openProject(i);
      else step(d);
    };

    const onMove = (e: PointerEvent) => {
      const dy = e.clientY - sy;
      moved = Math.max(moved, Math.abs(dy));
      if (moved > 6) S.dragging = true; // a plain click must NOT fold the cover back
      if (!S.dragging) return;
      S.target = st - dy / unitPx();
      S.idleAt = performance.now();
      samples.push({ t: performance.now(), y: e.clientY });
      if (samples.length > 6) samples.shift();
    };
    const onUp = (e: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      S.dragging = false;
      S.idleAt = performance.now();
      const start = Math.round(st);
      if (moved < 6) {
        S.target = start;
        tap(e.target);
        return;
      }
      const a = samples[0];
      const b = samples[samples.length - 1];
      let v = 0;
      if (a && b && b.t - a.t > 8) v = -(b.y - a.y) / (b.t - a.t) / unitPx(); // items per ms
      let dest = Math.round(S.target + clamp(v * 260, -3, 3));
      if (dest === start && moved > 10) dest = start + (S.target > start ? 1 : -1); // even a tiny swipe advances
      S.target = clamp(dest, start - 5, start + 5);
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.("[data-detail-viewport]")) return;
      if (locked()) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      S.dragging = false;
      sy = e.clientY;
      st = S.target;
      moved = 0;
      samples = [{ t: performance.now(), y: sy }];
      S.idleAt = performance.now();
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    };
    root.addEventListener("pointerdown", onDown);

    const onHover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      C.x = e.clientX;
      C.y = e.clientY;
      const r = root.getBoundingClientRect();
      const inRoot = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      const inPortal = !!(e.target as HTMLElement | null)?.closest?.("[data-work-portal]");
      C.inside = inRoot || inPortal;
    };
    const onLeave = () => {
      C.inside = false;
    };
    window.addEventListener("pointermove", onHover);
    document.documentElement.addEventListener("mouseleave", onLeave);

    const onKey = (e: KeyboardEvent) => {
      if (!enableKeys || locked()) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft") step(-1);
      else if (e.key === "Enter") openProject(((Math.round(S.pos) % n) + n) % n);
    };
    window.addEventListener("keydown", onKey);

    return () => {
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onHover);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("keydown", onKey);
    };
  }, [n, enableKeys, openProject, S, D, C]);

  const vars = (
    isDesktop
      ? { "--half": "64px", "--fs": "20px", "--tickw": "44px", "--tickh": "120px", "--edge": "32px", "--edgefs": "13px" }
      : { "--half": "34px", "--fs": "15px", "--tickw": "32px", "--tickh": "84px", "--edge": "12px", "--edgefs": "10px" }
  ) as React.CSSProperties;

  const rowStyle: React.CSSProperties = {
    position: "absolute",
    top: 0,
    height: 28,
    lineHeight: "28px",
    fontSize: "var(--fs)",
    fontWeight: 600,
    letterSpacing: "-0.02em",
    color: "#fff",
    whiteSpace: "nowrap",
    opacity: 0,
    visibility: "hidden",
    willChange: "transform, opacity",
  };
  const edgeStyle: React.CSSProperties = {
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    fontFamily: MONO,
    fontSize: "var(--edgefs)",
    letterSpacing: "0.04em",
    color: "rgba(255,255,255,.55)",
    height: ROLL_LH,
    lineHeight: `${ROLL_LH}px`,
  };

  return (
    <div
      ref={rootRef}
      className="work-root relative h-full w-full select-none overflow-hidden bg-black min-[1009px]:rounded-[16px]"
      style={{
        touchAction: openIndex !== null ? "auto" : "none",
        isolation: "isolate",
        clipPath: isDesktop ? "inset(0 round 16px)" : undefined,
        ...vars,
      }}
      aria-label="Selected work"
      data-project-viewport
    >
      <style>{`@media (pointer:fine){.work-root,.work-root *{cursor:none!important}}
.work-responsive-cover{background-image:var(--work-cover-desktop)}@media(max-width:1008px){.work-responsive-cover{background-image:var(--work-cover-mobile)}}
.detail-scroll{scrollbar-width:none}.detail-scroll::-webkit-scrollbar{display:none}`}</style>

      {/* covers: full-size layers. The "window" inside each one is scaled with a transform (no clip-path) */}
      {projects.map((p, i) => (
        <div
          key={p.id}
          ref={(el) => {
            cardEls.current[i] = el;
          }}
          data-card={i}
          role="button"
          aria-label={`Open ${p.title}`}
          className="pointer-events-none absolute left-0 top-0 h-full w-full"
          style={{ opacity: 0, visibility: "hidden" }}
        >
          <div
            ref={(el) => {
              winEls.current[i] = el;
            }}
            className="pointer-events-auto absolute left-0 top-0 overflow-hidden"
            style={{ width: 0, height: 0, contain: "strict" }}
          >
            {/* one cover-sized picture; it is never resized while the card grows */}
            <div
              ref={(el) => {
                innerEls.current[i] = el;
              }}
              className="absolute left-0 top-0 work-responsive-cover"
              style={{
                ...coverImageVars(p),
                width: 0,
                height: 0,
                backgroundSize: "cover",
                backgroundPosition: "center",
                willChange: "transform",
                backfaceVisibility: "hidden",
              }}
            />
            <div
              ref={(el) => {
                shadeEls.current[i] = el;
              }}
              className="absolute inset-0 bg-black"
              style={{ opacity: 0 }}
            />
          </div>
        </div>
      ))}

      {/* title list + ruler (sits ABOVE the detail so it can fade out / in over it) */}
      <div ref={listRef} className="pointer-events-none absolute inset-0 z-[35]" style={{ opacity: 0 }}>
        {projects.map((p, i) => (
          <React.Fragment key={p.id}>
            <div
              ref={(el) => {
                leftRows.current[i] = el;
              }}
              style={{ ...rowStyle, right: "calc(50% + var(--half))", transformOrigin: "100% 50%", textAlign: "right" }}
            >
              {p.category}
            </div>
            <div
              ref={(el) => {
                rightRows.current[i] = el;
              }}
              style={{ ...rowStyle, left: "calc(50% + var(--half))", transformOrigin: "0% 50%" }}
            >
              {p.mobileTitle ? (
                <>
                  <span className="hidden min-[1009px]:inline">{p.title}</span>
                  <span className="min-[1009px]:hidden">{p.mobileTitle}</span>
                </>
              ) : p.title}
            </div>
          </React.Fragment>
        ))}

        <div
          className="absolute left-1/2 top-1/2 overflow-hidden"
          style={{
            width: "var(--tickw)",
            height: "var(--tickh)",
            transform: "translate(-50%,-50%)",
            WebkitMaskImage: "linear-gradient(to bottom,transparent,#000 25%,#000 75%,transparent)",
            maskImage: "linear-gradient(to bottom,transparent,#000 25%,#000 75%,transparent)",
          }}
        >
          {Array.from({ length: n * TICKS_PER_PROJECT }).map((_, k) => (
            <div
              key={k}
              ref={(el) => {
                tickEls.current[k] = el;
              }}
              className="absolute left-0 top-1/2"
              style={{ width: "100%", height: 2, background: "#fff", opacity: 0, willChange: "transform, opacity" }}
            />
          ))}
        </div>

        <Readout ref={readoutRef} years={projects.map((p) => previewYear(p.year))} edgeStyle={edgeStyle} />
      </div>

      {/* custom cursor */}
      <div
        ref={cursorRef}
        className="pointer-events-none fixed left-0 top-0 z-[60] hidden items-center [@media(pointer:fine)]:flex"
        style={{ opacity: 0, willChange: "transform" }}
      >
        <span style={{ width: 18, height: 18, background: ACCENT, flex: "none" }} />
        <span
          ref={labelWrapRef}
          style={{
            marginLeft: 8,
            fontFamily: MONO,
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.04em",
            whiteSpace: "nowrap",
            opacity: 0,
            transition: "opacity 200ms",
            color: "#fff",
            mixBlendMode: "difference",
          }}
        >
          <span ref={labelA} />
          <span ref={labelB} style={{ opacity: 0.6 }} />
        </span>
      </div>
      {/* desktop: the red "IDEAS I'VE BROUGHT TO LIFE" panel takes the place of the clock panel (see IdeasPanel.tsx) */}
      {isDesktop && <IdeasPanel leftWidth={leftPanelWidth} />}
      {openIndex !== null && (
        <ProjectDetail
          project={projects[openIndex]}
          next={projects[(openIndex + 1) % n]}
          isDesktop={isDesktop}
          leftWidth={leftPanelWidth}
          geo={geo}
          onCloseStart={closeStarted}
          onClose={() => {
            syncTo(openIndex);
            closeProject();
          }}
          onNext={nextProject}
        />
      )}
    </div>
  );
}
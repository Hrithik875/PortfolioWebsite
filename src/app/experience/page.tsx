"use client";

/**
 * Experience page — fixed headline + sticky card stack
 * ------------------------------------------------------------------------------
 *   • "BEYOND THE THINGS I BUILD" is drawn on a canvas and shaded by the SAME
 *     fragment shader as the resume page (RGB split on scroll velocity + pointer
 *     velocity), but it never moves: it stays fixed behind the page.
 *   • Same background / ink / fringe colours as the resume page, light + dark,
 *     live-switching without rebuilding.
 *   • On load each headline row slides up out of its own mask (staggered). Only once
 *     that finishes does the card stack rise into its starting position (peeking in
 *     at the bottom of the screen). From there it scrolls to the centre, pins, and
 *     each card then flies away in turn.
 *
 * Dependencies:   npm i three lenis gsap      npm i -D @types/three
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { usePageTransition } from "@/components/PageTransition";
import Lenis from "lenis";
import * as THREE from "three";
import { CheckCircle2 } from "lucide-react";
import { EXPERIENCE_ITEMS } from "@/data/portfolio-data";
import { getFontFamily, whenFontsReady } from "@/lib/fonts-ready";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

/* ───────────────────────────── Card stack tunables ───────────────────────────── */

const CARD_COUNT = EXPERIENCE_ITEMS.length;
const MAX_VISIBLE_DEPTH = Math.max(CARD_COUNT - 1, 1); // every other card is visible behind the active one
const CARD_Y_OFFSET = 15 / MAX_VISIBLE_DEPTH; // % of card height per card (15% total peek)
const CARD_SCALE_STEP = 0.225 / MAX_VISIBLE_DEPTH; // scale lost per card (back card stays at 0.775)
const SCROLL_PER_CARD = 1.5; // viewport heights of scroll per card
const LAST_CARD_EXITS = true; // reference behaviour: last card also flies away. false = it stays parked.
const LENIS_LERP = 0.08;
const RISE_DURATION = 1.1; // s — stack rise-up after the headline has finished
const RISE_STAGGER = 0.08; // s between cards (front card first)
const RISE_DISTANCE_VH = 0.32; // how far below its resting place the stack starts
const RISE_FAILSAFE_MS = 8000; // rise + unlock scroll anyway if the headline never reports done

/**
 * Card images. Files live in /public/experience/ and are keyed by the experience item's numeric id
 * (1 = HPE, 2 = Samsung PRISM, 3 = Kshipani, 4 = Utsav Trayana, 5 = Webmaster, 6 = Regional Head,
 * 7 = Senior Coordinator). Every image is shown in the SAME 3:2 frame:
 *   • fit "cover"   → artwork that is already ~3:2 (certificate, Samsung banner): fills the frame, only a few px trimmed
 *   • fit "contain" → logos / odd ratios: shown whole, never cropped, on a panel colour matched to the logo
 *   • pad           → breathing room for logos that touch their own edges
 */
interface ExperienceMedia {
  src: string;
  alt: string;
  bg: string;
  fit: "cover" | "contain";
  pad?: string;
}

const EXPERIENCE_MEDIA: Record<number, ExperienceMedia> = {
  1: {
    src: "/experience/HPE_ceritificate.webp",
    alt: "HPE India R&D Career Preview Program certificate of appreciation",
    bg: "#292d3c",
    fit: "cover",
  },
  2: {
    src: "/experience/SamsungPrism.webp",
    alt: "Samsung PRISM logo",
    bg: "#ffffff",
    fit: "cover",
  },
  3: {
    src: "/experience/kshipani-logo.webp",
    alt: "Kshipani Tech Ventures logo",
    bg: "#3c5070",
    fit: "contain",
  },
  4: {
    src: "/experience/utsav-logo.webp",
    alt: "Utsav Trayana logo",
    bg: "#15131c",
    fit: "contain",
    pad: "6%",
  },
  5: {
    src: "/experience/BMSCE-ACM-LOGO.webp",
    alt: "BMSCE ACM Student Chapter logo",
    bg: "#ffffff",
    fit: "contain",
    pad: "5%",
  },
  6: {
    src: "/experience/acm_logo.webp",
    alt: "ACM logo",
    bg: "#ffffff",
    fit: "contain",
  },
  7: {
    src: "/experience/acm_logo.webp",
    alt: "ACM logo",
    bg: "#ffffff",
    fit: "contain",
  },
};
/* ───────────────────────────── Headline tunables ───────────────────────────── */

const HEADLINE_ROWS: string[][] = [["BEYOND"], ["THE", "THINGS"], ["I", "BUILD"]];
const HEADLINE_LABEL = HEADLINE_ROWS.map((r) => r.join(" ")).join(" ");

const HEADLINE_WEIGHT = 900; // Nohemi Black. Lower it (800 / 700) for a lighter headline.
const HEADLINE_TRACKING = -0.01; // em
const HEADLINE_PITCH = 1.325; // row pitch as a multiple of the cap height (measured from the mock-up)
const HEADLINE_FIRST_CAP_TOP = 0.15; // share of the viewport height
const HEADLINE_MAX_BLOCK = 0.76; // headline block may use at most this share of the viewport height
const HEADLINE_MAX_WIDTH_SHARE = 0.985;
const HEADLINE_PAD_LEFT_VW = 1.3;
const COMPACT_PAD_LEFT_VW = 2.5;
const COMPACT_QUERY = "(max-width: 899px) and (orientation: portrait)";

/* Load animation: every row slides up from below inside its own mask (measured from the reference video) */
const INTRO_DELAY = 0.3; // s
const INTRO_DURATION = 0.85; // s per row
const INTRO_STAGGER = 0.1; // s between rows (0.07 when there are more than 3 rows)
const INTRO_SHIFT = 1.25; // start offset, in cap heights

/* ───────────── Headline distortion (same feel as the resume page) ───────────── */

const SCROLL_REF_SPEED = 800; // px/s
const SCROLL_REF_SPLIT = 10; // px of split at REF speed
const SCROLL_CURVE = 2;
const SCROLL_DEAD = 200; // px/s ignored
const SCROLL_MAX = 18; // px cap
const SCROLL_VEL_TAU = 0.18; // s

const HOVER_REF_SPEED = 1500; // px/s
const HOVER_REF_SPLIT = 30; // px of split at REF speed
const HOVER_CURVE = 1.4;
const HOVER_DEAD = 40; // px/s ignored
const HOVER_MAX = 36; // px cap
const POINTER_VEL_TAU = 0.05; // s
const HOVER_SETTLE_TAU = 0.14; // s
const HOVER_RADIUS = 0.3; // share of the headline font size

/* ───────────────────────────── Themes (same as resume) ───────────────────────────── */

type ThemeName = "light" | "dark";

interface Theme {
  bg: string;
  ink: string;
  fringe: [string, string, string, string];
}

const THEMES: Record<ThemeName, Theme> = {
  light: {
    bg: "#d9dad6",
    ink: "#000000",
    fringe: ["#f5e100", "#00e8ff", "#e8141c", "#1423ff"],
  },
  dark: {
    bg: "#101010",
    ink: "#f3f2ee",
    fringe: ["#f5e100", "#00e8ff", "#ff2a33", "#3c4dff"],
  },
};

function detectTheme(): ThemeName {
  const roots = [document.documentElement, document.body];
  for (const el of roots) {
    if (!el) continue;
    const attr = (
      el.getAttribute("data-theme") ||
      el.getAttribute("data-mode") ||
      ""
    ).toLowerCase();
    if (el.classList.contains("dark") || attr === "dark") return "dark";
    if (el.classList.contains("light") || attr === "light") return "light";
  }
  const cs = document.documentElement.style.colorScheme;
  if (cs === "dark" || cs === "light") return cs;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function subscribeTheme(cb: (t: ThemeName) => void): () => void {
  let cur = detectTheme();
  const check = () => {
    const next = detectTheme();
    if (next !== cur) {
      cur = next;
      cb(next);
    }
  };
  const mo = new MutationObserver(check);
  const opts = {
    attributes: true,
    attributeFilter: ["class", "data-theme", "data-mode", "style"],
  };
  mo.observe(document.documentElement, opts);
  if (document.body) mo.observe(document.body, opts);
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", check);
  return () => {
    mo.disconnect();
    mq.removeEventListener("change", check);
  };
}

/* ───────────────────────────── Helpers ───────────────────────────── */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const damp = (cur: number, target: number, tau: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-dt / tau));

const hexToVec3 = (hex: string) =>
  new THREE.Vector3(
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255,
  );

const hasLetterSpacing = (g: CanvasRenderingContext2D) => "letterSpacing" in g;
const setSpacing = (g: CanvasRenderingContext2D, px: number) => {
  (g as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
};

/** Explicitly request the face we draw with so the canvas never uses a fallback. */
async function ensureFonts(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const fam = getFontFamily("--font-sans");
  try {
    await document.fonts.load(`${HEADLINE_WEIGHT} 100px ${fam}`, "BEYONDTHINGSUIL ");
    await document.fonts.ready;
  } catch {
    /* draw with whatever is available */
  }
}

/** Widest row (em, incl. tracking) and cap height (em) of the headline font. */
function measureHeadline(rows: string[]) {
  const g = document.createElement("canvas").getContext("2d")!;
  g.font = `${HEADLINE_WEIGHT} 100px ${getFontFamily("--font-sans")}`;
  const native = hasLetterSpacing(g);
  if (native) setSpacing(g, HEADLINE_TRACKING * 100);
  let widest = 0;
  for (const row of rows) {
    let w = 0;
    if (native) w = g.measureText(row).width / 100;
    else for (const ch of row) w += g.measureText(ch).width / 100 + HEADLINE_TRACKING;
    widest = Math.max(widest, w);
  }
  if (native) setSpacing(g, 0);
  const capEm = g.measureText("H").actualBoundingBoxAscent / 100;
  return { widestEm: widest, capEm: capEm || 0.7 };
}

/** White-on-transparent mask; colours are applied in the shader. */
function drawHeadlineMask(
  rows: string[],
  fs: number,
  capPx: number,
  pitchPx: number,
  pad: number,
  padLeft: number,
  texW: number,
  texH: number,
  scale: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(texW * scale));
  canvas.height = Math.max(1, Math.round(texH * scale));
  const g = canvas.getContext("2d")!;
  g.scale(scale, scale);
  g.font = `${HEADLINE_WEIGHT} ${fs}px ${getFontFamily("--font-sans")}`;
  g.fillStyle = "#ffffff";
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  const track = HEADLINE_TRACKING * fs;
  const native = hasLetterSpacing(g);
  if (native) setSpacing(g, track);
  rows.forEach((row, ri) => {
    const baseline = pad + capPx + ri * pitchPx;
    const x0 = pad + padLeft;
    if (native) {
      g.fillText(row, x0, baseline);
    } else {
      let x = x0;
      for (const ch of row) {
        g.fillText(ch, x, baseline);
        x += g.measureText(ch).width + track;
      }
    }
  });
  return canvas;
}

/* ───────────────────────────── Shaders ───────────────────────────── */

const HEADLINE_VERTEX = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const HEADLINE_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uMask;
uniform vec2  uRes;
uniform float uPR;
uniform vec2  uTexSize;
uniform vec2  uOrigin;
uniform vec2  uScroll;
uniform vec2  uHover;
uniform vec2  uPointer;
uniform float uRadius;
uniform vec3  uBg;
uniform vec3  uInk;
uniform vec3  uC0;
uniform vec3  uC1;
uniform vec3  uC2;
uniform vec3  uC3;

// load animation (uAnim = 0 → fully revealed, no masking at all)
uniform float uAnim;
uniform float uT;
uniform float uDelay;
uniform float uDur;
uniform float uStagger;
uniform float uRows;
uniform float uRowTop0;  // top of the first row's mask box, stage px
uniform float uPitch;
uniform float uCap;
uniform float uShift;    // px every row starts below its resting place

float easeOut(float x) {
  x = clamp(x, 0.0, 1.0);
  return (1.0 - pow(2.0, -10.0 * x)) / (1.0 - pow(2.0, -10.0));
}

// progress (0..1) of the row that contains y; -1 when y is outside every row box
float rowProgress(float y, out float r, out float local) {
  r = floor((y - uRowTop0) / uPitch);
  local = y - uRowTop0 - r * uPitch;
  if (r < 0.0 || r >= uRows || local > uCap * 1.27) return -1.0;
  return clamp((uT - uDelay - r * uStagger) / uDur, 0.0, 1.0);
}

float cov(vec2 p, float m, vec2 off) {
  vec2 q = p - uOrigin - m * off;
  if (uAnim > 0.5) {
    float r;
    float local;
    float pr = rowProgress(p.y, r, local);
    // each row is only visible inside its own fixed box
    if (pr < 0.0) return 0.0;
    float shift = (1.0 - easeOut(pr)) * uShift;
    // ...and may only show its OWN glyphs: never the previous row sliding into this box
    if (local - shift < 0.0) return 0.0;
    q.y -= shift;
  }
  vec2 uv = vec2(q.x / uTexSize.x, 1.0 - q.y / uTexSize.y);
  return texture2D(uMask, uv).a;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uPR - gl_FragCoord.y) / uPR;
  vec2 d = (p - uPointer) / uRadius;
  float fall = exp(-dot(d, d));
  vec2 off = uScroll + uHover * fall;

  vec3 col = uBg;
  col = mix(col, uC0, cov(p, -1.0, off));
  col = mix(col, uC1, cov(p,  1.0, off));
  col = mix(col, uC2, cov(p, -0.5, off));
  col = mix(col, uC3, cov(p,  0.5, off));
  col = mix(col, uInk, cov(p, 0.0, off));

  // fade-in is applied to the FINISHED stack, not per colour layer, so the
  // fringe colours never show through while the row is still translucent
  if (uAnim > 0.5) {
    float r;
    float local;
    float pr = rowProgress(p.y, r, local);
    float a = pr < 0.0 ? 0.0 : smoothstep(0.0, 0.35, pr);
    col = mix(uBg, col, a);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ───────────────────────────── Headline scene ───────────────────────────── */

type Teardown = () => void;

async function buildHeadline(
  stage: HTMLElement,
  isStale: () => boolean,
  animate: boolean,
  onIntroDone: () => void,
): Promise<Teardown | null> {
  await whenFontsReady();
  await ensureFonts();
  if (isStale()) return null;

  let theme: Theme = THEMES[detectTheme()];

  const compact = window.matchMedia(COMPACT_QUERY).matches;
  const vw = stage.clientWidth;
  const vh = stage.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  /* rows + font size */
  const rows = compact ? HEADLINE_ROWS.flat() : HEADLINE_ROWS.map((r) => r.join(" "));
  const padLeft = ((compact ? COMPACT_PAD_LEFT_VW : HEADLINE_PAD_LEFT_VW) / 100) * vw;
  const { widestEm, capEm } = measureHeadline(rows);

  const fsByWidth = (vw * HEADLINE_MAX_WIDTH_SHARE - padLeft) / widestEm;
  const blockEm = capEm * (1 + (rows.length - 1) * HEADLINE_PITCH);
  const fsByHeight = (HEADLINE_MAX_BLOCK * vh) / blockEm;
  const fs = Math.min(fsByWidth, fsByHeight);

  const capPx = capEm * fs;
  const pitchPx = capPx * HEADLINE_PITCH;
  const firstCapTop = HEADLINE_FIRST_CAP_TOP * vh;
  const introStagger = rows.length > 3 ? 0.07 : INTRO_STAGGER;
  const introTotal = INTRO_DELAY + INTRO_DURATION + (rows.length - 1) * introStagger;

  /* mask texture (drawn once) */
  const pad = Math.ceil(0.2 * fs);
  const texW = vw + pad * 2;
  const texH = Math.ceil(capPx + (rows.length - 1) * pitchPx + pad * 2);
  const maskScale = clamp(Math.min(dpr, 1.5, 4096 / texW, 4096 / texH), 0.5, 2);
  const maskTexture = new THREE.CanvasTexture(
    drawHeadlineMask(rows, fs, capPx, pitchPx, pad, padLeft, texW, texH, maskScale),
  );
  maskTexture.minFilter = THREE.LinearFilter;
  maskTexture.magFilter = THREE.LinearFilter;
  maskTexture.generateMipmaps = false;
  maskTexture.wrapS = THREE.ClampToEdgeWrapping;
  maskTexture.wrapT = THREE.ClampToEdgeWrapping;

  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(dpr);
  renderer.setSize(vw, vh);
  Object.assign(renderer.domElement.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    opacity: "0",
    transition: "opacity .3s ease",
  });
  stage.appendChild(renderer.domElement);

  const uniforms = {
    uMask: { value: maskTexture },
    uRes: { value: new THREE.Vector2(vw, vh) },
    uPR: { value: dpr },
    uTexSize: { value: new THREE.Vector2(texW, texH) },
    uOrigin: { value: new THREE.Vector2(-pad, firstCapTop - pad) },
    uScroll: { value: new THREE.Vector2(0, 0) },
    uHover: { value: new THREE.Vector2(0, 0) },
    uPointer: { value: new THREE.Vector2(-1e5, -1e5) },
    uRadius: { value: HOVER_RADIUS * fs },
    uBg: { value: hexToVec3(theme.bg) },
    uInk: { value: hexToVec3(theme.ink) },
    uC0: { value: hexToVec3(theme.fringe[0]) },
    uC1: { value: hexToVec3(theme.fringe[1]) },
    uC2: { value: hexToVec3(theme.fringe[2]) },
    uC3: { value: hexToVec3(theme.fringe[3]) },

    uAnim: { value: animate ? 1 : 0 },
    uT: { value: 0 },
    uDelay: { value: INTRO_DELAY },
    uDur: { value: INTRO_DURATION },
    uStagger: { value: introStagger },
    uRows: { value: rows.length },
    uRowTop0: { value: firstCapTop - 0.15 * capPx },
    uPitch: { value: pitchPx },
    uCap: { value: capPx },
    uShift: { value: INTRO_SHIFT * capPx },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: HEADLINE_VERTEX,
    fragmentShader: HEADLINE_FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });
  const geometry = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  /* pointer tracking */
  let pointerX = -1e5;
  let pointerY = -1e5;
  let pointerOn = false;
  let lastPX = NaN;
  let lastPY = NaN;
  let pdx = 0;
  let pdy = 0;
  let pvx = 0;
  let pvy = 0;
  let hvx = 0;
  let hvy = 0;

  const track = (x: number, y: number) => {
    if (!Number.isNaN(lastPX)) {
      pdx += x - lastPX;
      pdy += y - lastPY;
    }
    lastPX = x;
    lastPY = y;
    pointerX = x;
    pointerY = y;
    pointerOn = true;
  };
  const release = () => {
    pointerOn = false;
    lastPX = NaN;
    lastPY = NaN;
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    track(e.clientX, e.clientY);
  };
  const onLeave = () => release();
  const onTouch = (e: TouchEvent) => {
    const t = e.touches[0];
    if (!t) {
      release();
      return;
    }
    track(t.clientX, t.clientY);
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  window.addEventListener("touchstart", onTouch, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });
  window.addEventListener("touchend", onTouch, { passive: true });
  window.addEventListener("touchcancel", onLeave, { passive: true });

  /* live theme switching */
  let dirty = true;
  const applyTheme = (name: ThemeName) => {
    theme = THEMES[name];
    uniforms.uBg.value.copy(hexToVec3(theme.bg));
    uniforms.uInk.value.copy(hexToVec3(theme.ink));
    uniforms.uC0.value.copy(hexToVec3(theme.fringe[0]));
    uniforms.uC1.value.copy(hexToVec3(theme.fringe[1]));
    uniforms.uC2.value.copy(hexToVec3(theme.fringe[2]));
    uniforms.uC3.value.copy(hexToVec3(theme.fringe[3]));
    dirty = true;
  };
  const unsubscribeTheme = subscribeTheme(applyTheme);

  const fringeScale = vw / 1884;
  const SCROLL_CAP = SCROLL_MAX * fringeScale;
  const HOVER_CAP = HOVER_MAX * fringeScale;
  const scrollRefSplit = SCROLL_REF_SPLIT * fringeScale;
  const hoverRefSplit = HOVER_REF_SPLIT * fringeScale;

  const scrollSplit = (v: number) => {
    const n = Math.max(0, Math.abs(v) - SCROLL_DEAD) / SCROLL_REF_SPEED;
    const mag = Math.pow(n, SCROLL_CURVE) * scrollRefSplit;
    return Math.sign(v) * Math.min(mag, SCROLL_CAP);
  };
  const hoverSplit = (v: number) => {
    const n = Math.max(0, Math.abs(v) - HOVER_DEAD) / HOVER_REF_SPEED;
    return Math.sign(v) * Math.pow(n, HOVER_CURVE) * hoverRefSplit;
  };

  const touchDevice = window.matchMedia("(pointer: coarse)").matches;
  let prevScroll = window.scrollY;
  let velocity = 0;
  let lastK = NaN;
  let lastHX = NaN;
  let lastHY = NaN;
  let lastPSX = NaN;
  let lastPSY = NaN;
  let shown = false;
  let last = performance.now();
  let animating = animate;
  let introStart = -1;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 1 / 240, 0.05);
    last = now;

    /* load animation clock (starts on the frame after the first draw, so shader compile doesn't eat it) */
    if (animating && shown) {
      if (introStart < 0) introStart = now;
      const t = (now - introStart) / 1000;
      uniforms.uT.value = t;
      if (t >= introTotal) {
        animating = false;
        uniforms.uAnim.value = 0;
        dirty = true;
        onIntroDone();
      }
    }

    /* the headline is fixed — scroll only drives the colour split */
    const sy = window.scrollY;
    const ds = sy - prevScroll;
    prevScroll = sy;
    velocity = damp(velocity, ds / dt, SCROLL_VEL_TAU, dt);
    let k = scrollSplit(velocity);
    if (Math.abs(k) < 0.05) k = 0;

    pvx = damp(pvx, pdx / dt, POINTER_VEL_TAU, dt);
    pvy = damp(pvy, pdy / dt, POINTER_VEL_TAU, dt);
    pdx = 0;
    pdy = 0;
    if (Math.abs(pvx) < 1) pvx = 0;
    if (Math.abs(pvy) < 1) pvy = 0;

    let vecX = hoverSplit(pvx);
    let vecY = hoverSplit(pvy);
    const vecMag = Math.hypot(vecX, vecY);
    if (vecMag > HOVER_CAP) {
      const sc = HOVER_CAP / vecMag;
      vecX *= sc;
      vecY *= sc;
    }
    hvx = damp(hvx, vecX, HOVER_SETTLE_TAU, dt);
    hvy = damp(hvy, vecY, HOVER_SETTLE_TAU, dt);
    if (Math.abs(hvx) < 0.02 && vecX === 0) hvx = 0;
    if (Math.abs(hvy) < 0.02 && vecY === 0) hvy = 0;

    /* on touch devices, stop redrawing once the cards cover the headline */
    const covered = touchDevice && sy > vh * 0.5;
    if (covered) {
      k = 0;
      hvx = 0;
      hvy = 0;
    }

    let psx = lastPSX;
    let psy = lastPSY;
    if (!covered && (pointerOn || hvx !== 0 || hvy !== 0)) {
      const rect = stage.getBoundingClientRect();
      psx = pointerX - rect.left;
      psy = pointerY - rect.top;
    }

    if (
      animating ||
      dirty ||
      k !== lastK ||
      hvx !== lastHX ||
      hvy !== lastHY ||
      psx !== lastPSX ||
      psy !== lastPSY
    ) {
      lastK = k;
      lastHX = hvx;
      lastHY = hvy;
      lastPSX = psx;
      lastPSY = psy;
      uniforms.uScroll.value.set(0, k);
      uniforms.uHover.value.set(hvx, hvy);
      uniforms.uPointer.value.set(
        Number.isNaN(psx) ? -1e5 : psx,
        Number.isNaN(psy) ? -1e5 : psy,
      );
      renderer.render(scene, camera);
      dirty = false;
      if (!shown) {
        shown = true;
        renderer.domElement.style.opacity = "1";
        if (!animate) onIntroDone();
      }
    }
  };
  let raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    unsubscribeTheme();
    window.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("touchstart", onTouch);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("touchend", onTouch);
    window.removeEventListener("touchcancel", onLeave);
    maskTexture.dispose();
    material.dispose();
    geometry.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

/* ───────────────────────────── Page ───────────────────────────── */

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function ExperiencePage() {
  const rootRef = useRef<HTMLElement | null>(null);
  const bgRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [theme, setTheme] = useState<ThemeName>("light");

  /** set once the headline's load animation has finished (or was skipped) */
  const introDoneRef = useRef(false);
  const { ready } = usePageTransition();
  /** installed by the stack effect; plays the rise-up */
  const riseRef = useRef<(() => void) | null>(null);
  const markIntroDone = () => {
    introDoneRef.current = true;
    riseRef.current?.();
  };

  /* keep the DOM/CSS side (background, card shadows) in sync with the theme */
  useIsoLayoutEffect(() => {
    setTheme(detectTheme());
    return subscribeTheme(setTheme);
  }, []);

  /* ── fixed WebGL headline ── */
  useEffect(() => {
    const bg = bgRef.current;
    if (!bg || !ready) return; // wait until the page has arrived

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      bg.classList.add("xp-fallback");
      markIntroDone();
      return;
    }

    let teardown: Teardown | null = null;
    let token = 0;
    let resizeTimer: number | undefined;
    let lastWidth = window.innerWidth;

    const start = async () => {
      const mine = ++token;
      teardown?.();
      teardown = null;
      try {
        // the load animation only plays once; rebuilds (resize) draw the final state
        const result = await buildHeadline(
          bg,
          () => mine !== token,
          !introDoneRef.current,
          markIntroDone,
        );
        if (mine !== token) {
          result?.();
          return;
        }
        teardown = result;
        bg.classList.remove("xp-fallback");
      } catch (err) {
        console.error("[experience] headline effect failed, using DOM text", err);
        bg.classList.add("xp-fallback");
        markIntroDone();
      }
    };
    start();

    const onResize = () => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(start, 250);
    };
    window.addEventListener("resize", onResize);

    return () => {
      token++;
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      teardown?.();
      teardown = null;
    };
  }, [ready]);


  /* ── smooth scroll + sticky card stack ── */
  useIsoLayoutEffect(() => {
    if (!ready) return;
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track) return;

    rootRef.current?.classList.add("xp-ready"); // reveal the cards now that their transforms are about to be set
    ScrollTrigger.config({ ignoreMobileResize: true });

    const compact = window.matchMedia(COMPACT_QUERY).matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const useLenis = !reduce && (!compact || window.matchMedia("(pointer: fine)").matches);

    let lenis: Lenis | null = null;
    let tick: ((time: number) => void) | null = null;
    if (useLenis) {
      lenis = new Lenis({ lerp: LENIS_LERP });
      lenis.on("scroll", ScrollTrigger.update);
      tick = (time: number) => lenis?.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    }

    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const cards = gsap.utils.toArray<HTMLElement>(".xp-card", stage);
      const total = cards.length;
      if (!total) return;

      const steps = LAST_CARD_EXITS ? total : Math.max(total - 1, 1);
      const segmentSize = 1 / steps;

      /* ── scroll lock while the intro + rise play (released when the stack has landed) ── */
      let locked = false;
      const stopEvent = (e: Event) => e.preventDefault();
      const stopKeys = (e: KeyboardEvent) => {
        if ([" ", "ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"].includes(e.key)) {
          e.preventDefault();
        }
      };
      const lock = () => {
        if (locked) return;
        locked = true;
        lenis?.stop();
        window.addEventListener("wheel", stopEvent, { passive: false });
        window.addEventListener("touchmove", stopEvent, { passive: false });
        window.addEventListener("keydown", stopKeys);
      };
      const unlock = () => {
        if (!locked) return;
        locked = false;
        lenis?.start();
        window.removeEventListener("wheel", stopEvent);
        window.removeEventListener("touchmove", stopEvent);
        window.removeEventListener("keydown", stopKeys);
      };

      /* ── resting stack; the whole stack additionally sits `y` px lower until it rises ── */
      const riseFrom = () => window.innerHeight * RISE_DISTANCE_VH;
      cards.forEach((card, i) => {
        const depth = Math.min(i, MAX_VISIBLE_DEPTH);
        gsap.set(card, {
          xPercent: -50,
          yPercent: -50 + depth * CARD_Y_OFFSET,
          y: riseFrom(),
          scale: 1 - depth * CARD_SCALE_STEP,
          rotationX: 0,
          autoAlpha: i > MAX_VISIBLE_DEPTH ? 0 : 1,
        });
      });

      lock();
      let risen = false;
      let failsafe = 0;
      const rise = () => {
        if (risen) return;
        risen = true;
        window.clearTimeout(failsafe);
        gsap.to(cards, {
          y: 0,
          duration: RISE_DURATION,
          ease: "power3.out",
          stagger: RISE_STAGGER,
          overwrite: "auto",
          onComplete: unlock,
        });
      };
      riseRef.current = rise;
      failsafe = window.setTimeout(rise, RISE_FAILSAFE_MS);
      if (introDoneRef.current) rise(); // headline already finished (e.g. effect re-ran)

      ScrollTrigger.create({
        // CSS `position: sticky` holds the stage (in step with native touch scrolling);
        // ScrollTrigger only reads the progress through the track.
        trigger: track,
        start: "top top",
        end: () => `+=${track.offsetHeight - stage.offsetHeight}`,
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const progress = self.progress;
          const activeIndex = Math.min(Math.floor(progress / segmentSize), total - 1);
          const segProgress = Math.min(1, (progress - activeIndex * segmentSize) / segmentSize);

          cards.forEach((card, i) => {
            if (i < activeIndex) {
              gsap.set(card, { yPercent: -250, rotationX: 35, autoAlpha: 0 });
            } else if (i === activeIndex) {
              gsap.set(card, {
                yPercent: gsap.utils.interpolate(-50, -200, segProgress),
                rotationX: gsap.utils.interpolate(0, 35, segProgress),
                scale: 1,
                autoAlpha: 1,
              });
            } else {
              const behind = i - activeIndex;
              const depth = Math.min(Math.max(behind - segProgress, 0), MAX_VISIBLE_DEPTH);
              gsap.set(card, {
                yPercent: -50 + depth * CARD_Y_OFFSET,
                rotationX: 0,
                scale: 1 - depth * CARD_SCALE_STEP,
                autoAlpha: behind > MAX_VISIBLE_DEPTH ? 0 : 1,
              });
            }
          });
        },
      });

      ScrollTrigger.refresh();
      return () => {
        window.clearTimeout(failsafe);
        gsap.killTweensOf(cards);
        riseRef.current = null;
        unlock();
      };
    });

    return () => {
      mm.revert();
      if (tick) gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis?.destroy();
    };
  }, [ready]);

  const total = EXPERIENCE_ITEMS.length;

  return (
    <main className="xp-root" data-xp-theme={theme} ref={rootRef}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* Fixed background headline (sticky 100svh layer that the content slides over) */}
      <div className="xp-bg" ref={bgRef}>
        <div className="xp-hl" role="heading" aria-level={1} aria-label={HEADLINE_LABEL}>
          <div className="xp-layer" aria-hidden="true">
            {HEADLINE_ROWS.map((row, ri) => (
              <span className="xp-row" key={ri}>
                {row.map((word, wi) => (
                  <React.Fragment key={wi}>
                    {wi > 0 ? " " : null}
                    <span className="xp-word">{word}</span>
                  </React.Fragment>
                ))}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="xp-content">
        {/* Lets the stack start low on the first screen, then scroll up to the centre */}
        <div className="xp-lead" aria-hidden="true" />

        {/* Scroll distance for the sticky stage */}
        <div ref={trackRef} className="xp-track">
        <section ref={stageRef} className="xp-stage" aria-label="Experience">
          {EXPERIENCE_ITEMS.map((item, idx) => {
            const media = EXPERIENCE_MEDIA[item.id];
            return (
              <article
                key={item.id}
                className="xp-card"
                style={{
                  zIndex: total - idx,
                  background: `var(--xp-c${(idx % 7) + 1})`,
                }}
              >
                <div className="flex h-full min-h-0 flex-col justify-start gap-4 p-5 sm:p-7 lg:gap-0 lg:p-[clamp(1.25rem,4.2svh,2.5rem)] [--xp-tile:clamp(6rem,20svh,12rem)]">
                  {/* Top: meta + title + description (full width on desktop) */}
                  <div className="min-h-0 shrink-0">
                    <div className="flex items-start justify-between gap-4 mb-4 lg:mb-[clamp(0.5rem,2.4svh,1.5rem)]">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="text-[11px] sm:text-xs font-bold px-3 py-1 rounded-full bg-white/15 text-white">
                          {item.type}
                        </span>
                        <span className="text-[11px] sm:text-xs font-mono font-bold text-white/80">
                          {item.timeframe}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs sm:text-sm font-mono text-white/60">
                        ({String(idx + 1).padStart(2, "0")})
                      </span>
                    </div>

                    <h2 className="text-[clamp(1.5rem,min(3.6vw,6svh),3.5rem)] font-black leading-[0.98] tracking-tight text-white max-w-[20ch] lg:max-w-[24ch]">
                      {item.engagement}
                    </h2>
                    <p className="mt-2 text-sm sm:text-base font-semibold text-white/85">
                      {item.subheading}
                    </p>
                    <p className="mt-3 text-[clamp(0.78rem,min(1.05vw,1.9svh),1rem)] max-lg:text-[clamp(0.85rem,2.2vw,0.95rem)] leading-relaxed font-normal text-white/70 line-clamp-3 sm:line-clamp-4 lg:line-clamp-5 lg:[@media(max-height:760px)]:line-clamp-3">
                      {item.description}
                    </p>
                  </div>

                  {/* Highlights + image. Mobile: stacked at the bottom. Desktop (lg:contents): the
                      highlights flow right under the description with a fixed gap (so they follow its
                      length), and the image is anchored bottom-right. */}
                  <div className="flex min-h-0 flex-1 flex-col gap-4 max-lg:mt-1 lg:contents">
                    <div className="space-y-3 max-lg:shrink-0 lg:mt-[clamp(0.5rem,2svh,1.25rem)] lg:max-w-[calc(100%_-_1.5_*_var(--xp-tile)_-_2.5rem)]">
                      <div className="space-y-1.5">
                        {item.highlights.slice(0, 3).map((h, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-2.5 text-[12.5px] sm:text-[13px] lg:text-sm text-white/80"
                          >
                            <CheckCircle2 size={14} className="shrink-0 mt-0.5 lg:mt-[3px] text-white/70" />
                            <span className="min-w-0">{h}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {media && (
                      <div
                        className="relative aspect-[3/2] h-[var(--xp-tile)] overflow-hidden rounded-xl ring-1 ring-white/15 max-lg:mt-auto max-lg:min-h-[4.5rem] max-lg:shrink max-lg:self-center lg:absolute lg:bottom-10 lg:right-10 lg:shrink-0"
                        style={{ background: media.bg }}
                      >
                        <Image
                          src={media.src}
                          alt={media.alt}
                          fill
                          sizes={media.fit === "contain" ? "192px" : "(min-width: 1024px) 288px, 240px"}
                          priority={idx === 0}
                          draggable={false}
                          className="select-none"
                          style={{ objectFit: media.fit, padding: media.pad }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
        </div>

        {/* Breathing room once the last card has left, so the headline is fully revealed */}
        <div className="xp-tail" aria-hidden="true" />
      </div>
    </main>
  );
}

/* ───────────────────────────── Styles ───────────────────────────── */

const CSS = `
html.lenis, html.lenis body { height: auto; }
.lenis.lenis-smooth { scroll-behavior: auto !important; }
.lenis.lenis-stopped { overflow: hidden; }

.xp-root {
  --xp-bg: ${THEMES.light.bg};
  --xp-ink: ${THEMES.light.ink};

  /* card colours */
  --xp-c1: #e5352c;
  --xp-c2: #e8651a;
  --xp-c3: #3a2b9e;
  --xp-c4: #8f3099ff;
  --xp-c5: #1e8bacff;
  --xp-c6: #114c7cff;
  --xp-c7: #4e9442ff;
  --xp-edge: rgba(255, 255, 255, 0.12);
  --xp-shadow: rgba(0, 0, 0, 0.35);

  /* stack geometry */
  --xp-card-top: 54svh;
  --xp-card-h: clamp(26rem, 59svh, 40rem);
  --xp-card-w: min(65%, 1180px);
  --xp-start: 83svh; /* where the top of the first card sits on page load */

  position: relative;
  background: var(--xp-bg);
  color: var(--xp-ink);
}
:root[data-theme="dark"] .xp-root,
:is(.dark) .xp-root,
.xp-root[data-xp-theme="dark"] {
  --xp-bg: ${THEMES.dark.bg};
  --xp-ink: ${THEMES.dark.ink};
  --xp-c1: #e5352c;
  --xp-c2: #e8651a;
  --xp-c3: #3a2b9e;
  --xp-c4: #8f3099ff;
  --xp-c5: #1e8bacff;
  --xp-c6: #114c7cff;
  --xp-c7: #4e9442ff;
  --xp-edge: rgba(255, 255, 255, 0.14);
  --xp-shadow: rgba(0, 0, 0, 0.6);
}
:root[data-theme="light"] .xp-root {
  --xp-bg: ${THEMES.light.bg};
  --xp-ink: ${THEMES.light.ink};
}

/*
 * Fixed headline layer. The headline and the content share ONE grid cell, so the
 * sticky layer is released at the bottom of the page and scrolls away together with
 * it (the footer then follows in normal flow instead of sliding over the headline).
 * Do not use a negative margin here: it lets the sticky layer overhang the footer.
 */
.xp-root {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}
.xp-bg {
  grid-area: 1 / 1;
  align-self: start;
  position: sticky;
  top: 0;
  height: 100svh;
  width: 100%;
  overflow: hidden;
  background: var(--xp-bg);
  z-index: 0;
}

/* DOM headline: accessible text + fallback. Hidden once the canvas takes over. */
.xp-hl { position: absolute; left: 0; top: 0; width: 100%; opacity: 0; pointer-events: none; }
.xp-fallback .xp-hl { opacity: 1; }
.xp-layer {
  width: 100%;
  padding-left: ${HEADLINE_PAD_LEFT_VW}vw;
  padding-top: 11svh;
  box-sizing: border-box;
  color: var(--xp-ink);
}
.xp-row {
  display: block;
  white-space: pre;
  font-family: var(--font-sans-stack);
  font-weight: ${HEADLINE_WEIGHT};
  font-size: min(16.2vw, 22svh);
  line-height: 0.93;
  letter-spacing: ${HEADLINE_TRACKING}em;
  text-transform: uppercase;
}
.xp-word { display: inline; }

.xp-content { grid-area: 1 / 1; min-width: 0; position: relative; z-index: 1; }

/* spacer that lets the first card start at --xp-start */
.xp-lead { height: calc(var(--xp-start) - var(--xp-card-top) + var(--xp-card-h) / 2); }
.xp-tail { height: 35svh; }

.xp-track { height: calc(100lvh + ${CARD_COUNT * SCROLL_PER_CARD * 100}svh); }

.xp-stage {
  position: sticky;
  top: 0;
  width: 100%;
  height: 100lvh; /* large viewport: no gap when the mobile address bar hides */
  overflow: hidden;
  perspective: 850px;
}

/* cards stay hidden until their transforms are set (avoids a flash before hydration) */
.xp-root:not(.xp-ready) .xp-card { visibility: hidden; }

.xp-card {
  position: absolute;
  top: var(--xp-card-top);
  left: 50%;
  width: var(--xp-card-w);
  height: var(--xp-card-h);
  border-radius: 1.25rem;
  overflow: hidden;
  color: #fff;
  transform-origin: center bottom;
  will-change: transform;
  box-shadow:
    inset 0 1px 0 var(--xp-edge),
    0 30px 60px -30px var(--xp-shadow);
}

@media (min-width: 1024px) and (max-height: 820px) {
  .xp-root {
    --xp-card-top: 52svh;
    --xp-card-h: clamp(26rem, 68svh, 40rem);
  }
}

@media (max-width: 1023px) {
  .xp-root {
    --xp-card-top: 55svh;
    --xp-card-h: 74svh;
    --xp-card-w: calc(100% - 2rem);
  }
  .xp-card { border-radius: 1rem; }
}

/* phones / portrait tablets: one word per line, like the resume page */
@media (max-width: 899px) and (orientation: portrait) {
  .xp-layer { padding-left: ${COMPACT_PAD_LEFT_VW}vw; }
  .xp-row { font-size: min(25vw, 12svh); white-space: normal; }
  .xp-word { display: block; }
}

/* No-motion fallback: plain stacked list, no pinning */
@media (prefers-reduced-motion: reduce) {
  .xp-lead { height: 40svh; }
  .xp-track { height: auto; }
  .xp-stage {
    position: relative;
    height: auto;
    perspective: none;
    overflow: visible;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1.5rem;
    padding: 1rem;
  }
  .xp-card {
    position: relative;
    top: auto;
    left: auto;
    width: min(100%, 1180px);
    height: auto;
    min-height: 28rem;
  }
}
`;
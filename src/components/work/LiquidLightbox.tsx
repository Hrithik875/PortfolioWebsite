"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { GalleryBlock } from "./Projects";

/**
 * LiquidLightbox — the gallery lightbox, powered by the "Liquid Drag" WebGL carousel (React Bits).
 *
 * Structure is the same as the old lightbox:
 *   OPEN   the clicked picture zooms smoothly from where it sits in the gallery to the centre of a black stage (DOM,
 *          FLIP – the landing spot is computed from geometry, never read off the animated element), then hands over –
 *          invisibly – to the WebGL canvas.
 *   BROWSE drag (finger OR mouse), swipe, round arrow buttons, ← → ↑ ↓ keys or the wheel. Every change of picture is the
 *          liquid curtain from the reference: it bows around the pointer, bends the picture, splits the colours and
 *          leaves a glint on the edge. A fast flick throws the curtain across.
 *   CLOSE  Esc / CLOSE / (phones) swipe down. The picture shrinks back into its place in the gallery.
 *
 * Differences to the reference component (everything else is its code, line for line):
 *   • no titles – every slide is ONE picture (or video) of ANY aspect ratio, fitted into the stage, with rounded corners
 *   • the stage is black, the pictures are masked with a rounded-rect SDF in the shader (so nothing is baked per size)
 *   • videos are uploaded to their texture frame by frame while they are on screen
 *   • no WebGL2? → the plain DOM pictures are shown and swapped with a short fade
 */

const MONO = 'var(--font-mono, ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace)';
const SMOOTH = "cubic-bezier(.4,0,.2,1)";
const MOVE = "cubic-bezier(.76,0,.24,1)";
const RADIUS = 10; // rounded corners of every picture (same as the gallery)
const STAGE_RGB = [5 / 255, 5 / 255, 5 / 255]; // #050505 – the stage colour
const MAX_SIDE = 2560; // bigger pictures are scaled down before they become textures
const DURATION = 0.85; // seconds of one slide change (the reference default)
const DISTORTION = 1;
const DISPERSION = 1;
const SHINE = 0.7; // the glint is a little softer on black than on the reference's coloured backgrounds

type Box = { l: number; t: number; w: number; h: number };

type Props = {
  blocks: GalleryBlock[];
  startIndex: number;
  isDesktop: boolean;
  getBox: () => Box;
  getSource: (i: number) => HTMLElement | null;
  onClose: () => void;
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** a video's still frame – generated next to the video by scripts/optimize-media.mjs (name.mp4 → name.poster.webp) */
const posterOf = (src: string) => src.replace(/\.(mp4|webm|mov)$/i, ".poster.webp");

/* ───────────────────────── stage geometry ───────────────────────── */

function stageOf(box: Box, desktop: boolean) {
  const padT = desktop ? 48 : 64;
  const padB = desktop ? 112 : 104;
  const padX = desktop ? Math.max(40, box.w * 0.08) : 14;
  return { padT, maxW: Math.max(60, box.w - padX * 2), maxH: Math.max(60, box.h - padT - padB) };
}

/** where a picture sits on the stage (px, relative to the stage) */
function fitBlock(b: GalleryBlock, box: Box, desktop: boolean) {
  const s = stageOf(box, desktop);
  const w = Math.min(s.maxW, s.maxH * b.ratio);
  const h = w / b.ratio;
  return { l: (box.w - w) / 2, t: s.padT + (s.maxH - h) / 2, w, h };
}

/* ───────────────────────── WebGL ───────────────────────── */

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * The reference fragment shader with the title layer removed and the product layer replaced by "a picture in a rounded
 * rectangle". rectA / rectB = centre (xy) and half size (zw) of the picture, in uv units of the stage (y runs down).
 */
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 fragColor;
uniform sampler2D texA;
uniform sampler2D texB;
uniform vec4 rectA;
uniform vec4 rectB;
uniform vec2 res;
uniform vec3 bg;
uniform vec3 effects;
uniform float radius;
uniform float progress;
uniform float velocity;
uniform float pointerY;

float bell(float x) { return exp(-x * x); }

vec4 pic(sampler2D tex, vec2 p, vec4 rect, vec2 dx, vec2 dy) {
  vec2 inv = 0.5 / rect.zw;
  vec2 t = (p - rect.xy) * inv + 0.5;
  vec2 q = abs(p - rect.xy) * res - rect.zw * res + vec2(radius);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  float m = 1.0 - smoothstep(-0.7, 0.7, sd);
  if (m <= 0.0) return vec4(0.0);
  return textureGrad(tex, clamp(t, 0.0, 1.0), dx * inv * 0.8, dy * inv * 0.8) * m;
}

vec3 layer(sampler2D tex, vec2 p, vec4 rect, vec2 dx, vec2 dy, float split) {
  vec4 c = pic(tex, p, rect, dx, dy);
  if (split < 0.00005) return c.rgb + bg * (1.0 - c.a);
  vec4 r = pic(tex, p - vec2(split, 0.0), rect, dx, dy);
  vec4 b = pic(tex, p + vec2(split, 0.0), rect, dx, dy);
  return vec3(r.r, c.g, b.b) + bg * (1.0 - vec3(r.a, c.a, b.a));
}

vec3 slide(vec2 p, float offset, sampler2D tex, vec4 rect, vec2 dx, vec2 dy, float split) {
  rect.x -= offset * 0.26;
  return layer(tex, p, rect, dx, dy, split);
}

void main() {
  float aspect = res.x / res.y;
  float amount = smoothstep(0.0, 0.18, min(progress, 1.0 - progress));
  float speed = clamp(velocity, -3.0, 3.0);
  float y = uv.y - pointerY;
  float bow = bell(y * 3.45);
  float curl = cos(uv.y * 6.28 - 0.45) * 0.017;
  float edge = 1.125 - 1.25 * progress + amount * (curl + 0.035 * speed - 0.185 * tanh(speed * 0.62) * bow);
  float d = uv.x - edge;
  float w = 1.0 + 0.08 * sin(uv.y * 5.4 - progress * 4.0) - 0.16 * bow;
  float x = d / w;
  float lens = bell(x * (14.0 + 2.0 * bow));
  float band = bell(x * 6.2);
  vec2 p = uv;
  p.x += (x * 1.22 * lens - 0.004 * sin(x * 48.0) * band + 0.012 * speed * band) * amount * effects.x;
  p.y += (y * 0.023 * lens + 0.013 * sin(uv.y * 7.5 + x * 21.0) * band) * amount * effects.x;
  float split = (0.006 * lens + 0.0018 * band) * effects.y * amount / max(aspect, 0.4);
  vec2 dx = dFdx(p);
  vec2 dy = dFdy(p);
  float mixEdge = smoothstep(-0.014, 0.014, d);
  vec3 color = bg;
  if (mixEdge < 1.0) color = slide(p, progress, texA, rectA, dx, dy, split);
  if (mixEdge > 0.0) {
    vec3 other = slide(p, progress - 1.0, texB, rectB, dx, dy, split);
    color = mixEdge == 1.0 ? other : mix(color, other, mixEdge);
  }
  float ridge = x + 0.023 * cos(uv.y * 6.28) + 0.008 + 0.008 * sin(uv.y * 14.0);
  float glint = smoothstep(-1.25, 1.25, speed);
  float gleam = 0.19 * bell(ridge * 63.0) + 0.095 * bell(ridge * 34.0);
  gleam += mix(0.23, 0.035, glint) * bell((ridge + 0.083) * 90.0);
  gleam += mix(0.052, 0.223, glint) * bell((ridge - 0.134) * 92.0);
  gleam += 0.075 * bell((ridge - 0.207) * 52.0) + 0.061 * bell((ridge + 0.174) * 44.0);
  color += amount * effects.z * (gleam * (1.0 - color * 0.62) + 0.13 * band * (0.53 - color));
  fragColor = vec4(color, 1.0);
}`;

function makeProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("[LiquidLightbox] shader link failed:", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  return program;
}

type Entry = {
  tex: WebGLTexture;
  image: HTMLImageElement; // the picture – or, for a video, its poster frame
  video: HTMLVideoElement | null;
  isVideo: boolean;
  ready: boolean;
  last: number; // currentTime of the last video frame that was uploaded
};

type DrawOpts = { radius: number; rectOf: (i: number) => number[] };

/** 0 = nothing drawn (a texture is not ready) · 1 = drawn · 2 = drawn and a video is playing (keep the frames coming) */
type Drawn = 0 | 1 | 2;

function createRenderer(canvas: HTMLCanvasElement, blocks: GalleryBlock[], refresh: () => void) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const program = makeProgram(gl);
  if (!program) return null;
  const U: Record<string, WebGLUniformLocation | null> = {};
  for (const key of ["res", "progress", "velocity", "pointerY", "bg", "rectA", "rectB", "effects", "radius"]) {
    U[key] = gl.getUniformLocation(program, key);
  }
  gl.uniform1i(gl.getUniformLocation(program, "texA"), 0);
  gl.uniform1i(gl.getUniformLocation(program, "texB"), 1);
  gl.uniform3fv(U.bg, STAGE_RGB);
  gl.uniform3f(U.effects, DISTORTION, DISPERSION, SHINE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const scratch = document.createElement("canvas");
  const cache = new Map<number, Entry>();

  function params(tex: WebGLTexture) {
    gl!.bindTexture(gl!.TEXTURE_2D, tex);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
  }

  function uploadFrame(entry: Entry) {
    const v = entry.video;
    if (!v || v.readyState < 2 || v.currentTime === entry.last) return;
    entry.last = v.currentTime;
    gl!.bindTexture(gl!.TEXTURE_2D, entry.tex);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, v);
  }

  /** starts (creating it the first time) the <video> of a slide that is on screen */
  function activate(entry: Entry, index: number) {
    if (!entry.isVideo) return;
    let v = entry.video;
    if (!v) {
      v = document.createElement("video");
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.setAttribute("playsinline", "");
      v.disablePictureInPicture = true;
      v.preload = "auto";
      v.addEventListener("loadeddata", () => {
        if (cache.get(index) !== entry) return;
        uploadFrame(entry);
        entry.ready = true;
        refresh();
      });
      v.src = blocks[index].src;
      entry.video = v;
    }
    if (v.paused) v.play().catch(() => {});
  }

  function load(index: number): Entry {
    const hit = cache.get(index);
    if (hit) return hit;
    const block = blocks[index];
    const isVideo = block.type === "video";
    const tex = gl!.createTexture()!;
    params(tex);
    const image = new Image();
    const entry: Entry = { tex, image, video: null, isVideo, ready: false, last: -1 };
    cache.set(index, entry);
    image.decoding = "async";
    image.onload = () => {
      if (cache.get(index) !== entry) return;
      if (isVideo && entry.last >= 0) return; // a real video frame is already there – the poster must not replace it
      let source: TexImageSource = image;
      const big = Math.max(image.naturalWidth, image.naturalHeight);
      if (big > MAX_SIDE) {
        const k = MAX_SIDE / big;
        scratch.width = Math.max(1, Math.round(image.naturalWidth * k));
        scratch.height = Math.max(1, Math.round(image.naturalHeight * k));
        scratch.getContext("2d")!.drawImage(image, 0, 0, scratch.width, scratch.height);
        source = scratch;
      }
      gl!.bindTexture(gl!.TEXTURE_2D, tex);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, source);
      if (!isVideo) {
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
        gl!.generateMipmap(gl!.TEXTURE_2D);
      }
      entry.ready = true;
      refresh();
    };
    image.onerror = () => {
      if (cache.get(index) !== entry) return;
      // a missing file must never block the lightbox: an empty (transparent) slide, the others keep working
      gl!.bindTexture(gl!.TEXTURE_2D, tex);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, 1, 1, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, new Uint8Array(4));
      if (!isVideo) entry.ready = true;
      refresh();
    };
    image.src = isVideo ? posterOf(block.src) : block.src;
    return entry;
  }

  function remove(entry: Entry, index: number) {
    entry.image.onload = null;
    entry.image.onerror = null;
    if (entry.video) {
      entry.video.pause();
      entry.video.removeAttribute("src");
      entry.video.load();
    }
    gl!.deleteTexture(entry.tex);
    cache.delete(index);
  }

  return {
    draw(position: number, speed: number, y: number, o: DrawOpts, at: (n: number) => number): Drawn {
      const base = Math.floor(position);
      const progress = position - base;
      const current = at(base);
      const next = at(base + 1);
      const prev = at(base - 1);
      const a = load(current);
      const b = progress ? load(next) : a;
      activate(a, current);
      if (progress) activate(b, next);
      if (!progress && a.ready) {
        load(next);
        load(prev);
      }
      cache.forEach((entry, index) => {
        const shown = index === current || (progress > 0 && index === next);
        if (!shown && entry.video && !entry.video.paused) entry.video.pause();
        if (!progress && index !== current && index !== next && index !== prev) remove(entry, index);
      });
      if (!a.ready || !b.ready) return 0;

      uploadFrame(a);
      if (b !== a) uploadFrame(b);
      gl!.activeTexture(gl!.TEXTURE0);
      gl!.bindTexture(gl!.TEXTURE_2D, a.tex);
      gl!.activeTexture(gl!.TEXTURE1);
      gl!.bindTexture(gl!.TEXTURE_2D, b.tex);
      gl!.uniform4fv(U.rectA, o.rectOf(current));
      gl!.uniform4fv(U.rectB, o.rectOf(progress ? next : current));
      gl!.uniform2f(U.res, canvas.width, canvas.height);
      gl!.uniform1f(U.radius, o.radius);
      gl!.uniform1f(U.progress, progress);
      gl!.uniform1f(U.velocity, speed);
      gl!.uniform1f(U.pointerY, y);
      gl!.viewport(0, 0, canvas.width, canvas.height);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
      const playing = (a.video && !a.video.paused) || (b !== a && b.video && !b.video.paused);
      return playing ? 2 : 1;
    },
    dispose() {
      cache.forEach(remove);
      gl!.deleteProgram(program);
    },
  };
}

/* ───────────────────────── component ───────────────────────── */

type Controls = { go: (step: number) => void; refresh: () => void; settle: () => number };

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

const srOnly: React.CSSProperties = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };

export default function LiquidLightbox({ blocks, startIndex, isDesktop, getBox, getSource, onClose }: Props) {
  const N = blocks.length;
  const [box, setBox] = useState<Box>(getBox);
  const [cur, setCur] = useState(startIndex);
  const [barOn, setBarOn] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stillEls = useRef<(HTMLDivElement | null)[]>([]);
  const controls = useRef<Controls | null>(null);
  const boxRef = useRef(box);
  const blocksRef = useRef(blocks);
  const desktopRef = useRef(isDesktop);
  boxRef.current = box;
  blocksRef.current = blocks;
  desktopRef.current = isDesktop;

  const closing = useRef(false);
  const closed = useRef(false);
  const openDone = useRef(false);
  const live = useRef(false); // true while the canvas is what the person sees
  const shownStill = useRef<number | null>(null);
  const closeRef = useRef<() => void>(() => {});

  /* the plain DOM pictures: used for the grow / shrink (FLIP) and as the fallback without WebGL2 */
  const showStill = useCallback((i: number | null) => {
    if (shownStill.current === i) return;
    const prev = shownStill.current;
    shownStill.current = i;
    stillEls.current.forEach((el, k) => {
      if (el) el.style.visibility = k === i ? "visible" : "hidden";
    });
    if (i !== null && prev !== null && openDone.current && !closing.current) {
      stillEls.current[i]?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: SMOOTH });
    }
  }, []);

  const finishClose = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    onClose();
  }, [onClose]);

  /**
   * Where picture `i` rests on the stage, in viewport px. Computed from the stage geometry and NOT read from the DOM
   * element itself: that element is the one being animated, so measuring it mid-animation (or when React Strict Mode
   * runs the open effect twice) returned a shifted box and made the grow collapse into an abrupt jump.
   */
  const restRect = useCallback((i: number) => {
    const r = rootRef.current!.getBoundingClientRect();
    const f = fitBlock(blocksRef.current[i], boxRef.current, desktopRef.current);
    return { left: r.left + f.l, top: r.top + f.t, width: f.w, height: f.h };
  }, []);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    setBarOn(false);
    const i = controls.current ? controls.current.settle() : 0;
    // hand over from the canvas to the DOM picture of the slide we are on, then shrink it back into the gallery
    live.current = false;
    if (canvasRef.current) canvasRef.current.style.visibility = "hidden";
    showStill(i);
    const src = getSource(i);
    const still = stillEls.current[i];
    const dur = 700;
    backRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur * 0.85, delay: dur * 0.2, easing: SMOOTH, fill: "forwards" });
    if (src && still) {
      // the gallery may have been left far from the picture we are closing onto → bring it into view first
      const sc = src.closest<HTMLElement>("[data-scroller]");
      if (sc) {
        const sr = sc.getBoundingClientRect();
        const r0 = src.getBoundingClientRect();
        if (r0.bottom < sr.top + 40 || r0.top > sr.bottom - 40) sc.scrollTop += r0.top + r0.height / 2 - (sr.top + sr.height / 2);
      }
      const a = src.getBoundingClientRect();
      const b = restRect(i);
      const dx = a.left + a.width / 2 - (b.left + b.width / 2);
      const dy = a.top + a.height / 2 - (b.top + b.height / 2);
      const s = a.width / Math.max(1, b.width);
      still.getAnimations().forEach((x) => x.cancel()); // closing while it was still growing: start from rest
      const anim = still.animate([{ transform: "translate3d(0,0,0) scale(1)" }, { transform: `translate3d(${dx}px,${dy}px,0) scale(${s})` }], {
        duration: dur,
        easing: MOVE,
        fill: "forwards",
      });
      anim.onfinish = finishClose;
    }
    window.setTimeout(finishClose, dur + 260);
  }, [getSource, finishClose, showStill, restRect]);
  closeRef.current = close;

  /* mount: the clicked picture grows from where it sits in the gallery; then the canvas takes over */
  useLayoutEffect(() => {
    openDone.current = false;
    closing.current = false;
    closed.current = false;
    live.current = false;
    shownStill.current = null;
    showStill(startIndex);
    const src = getSource(startIndex);
    const still = stillEls.current[startIndex];
    let timer = 0;
    let anim: Animation | null = null;
    const finishOpen = () => {
      if (openDone.current) return;
      openDone.current = true;
      controls.current?.refresh();
    };
    if (src && still) {
      still.getAnimations().forEach((x) => x.cancel()); // a leftover animation (Strict Mode, hot reload) must not exist
      const a = src.getBoundingClientRect(); // where the picture sits in the gallery
      const b = restRect(startIndex); // where it ends up: the centre of the stage
      const dx = a.left + a.width / 2 - (b.left + b.width / 2);
      const dy = a.top + a.height / 2 - (b.top + b.height / 2);
      const s = a.width / Math.max(1, b.width);
      const grow = still.animate([{ transform: `translate3d(${dx}px,${dy}px,0) scale(${s})` }, { transform: "translate3d(0,0,0) scale(1)" }], {
        duration: 820,
        easing: MOVE,
        fill: "both",
      });
      anim = grow;
      grow.onfinish = () => {
        grow.cancel();
        finishOpen();
      };
      timer = window.setTimeout(finishOpen, 1100); // e.g. the tab was in the background
    } else {
      finishOpen();
    }
    backRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: SMOOTH, fill: "forwards" });
    const t = window.setTimeout(() => setBarOn(true), 420);
    return () => {
      clearTimeout(t);
      clearTimeout(timer);
      if (anim) {
        anim.onfinish = null;
        anim.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* stage resized → re-measure */
  useEffect(() => {
    const onResize = () => setBox(getBox());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [getBox]);

  /* the slides' sources – the renderer is only rebuilt when the pictures themselves change, not when a ratio gets measured */
  const playlist = blocks.map((b) => `${b.type ?? "image"}:${b.src}`).join("|");

  /* ───────── the carousel: reference tick / drag / tween code ───────── */
  useEffect(() => {
    if (!N) return;
    const host = rootRef.current!;
    const canvas = canvasRef.current!;
    const slides = blocksRef.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const at = (n: number) => ((n % N) + N) % N;
    let frame = 0;
    let last = 0;
    let selected = startIndex;
    let position = startIndex;
    let target = startIndex;
    let velocity = 0;
    let pointerY = 0.5;
    let drag: { id: number; x: number; x0: number; y0: number; dy: number; axis: "" | "x" | "y"; origin: number; bounds: DOMRect; time: number; speed: number; touch: boolean } | null = null;
    let tween: { from: number; to: number; start: number; length: number; momentum: number | null } | null = null;

    const rectOf = (i: number) => {
      const bx = boxRef.current;
      const f = fitBlock(blocksRef.current[i], bx, desktopRef.current);
      return [(f.l + f.w / 2) / bx.w, (f.t + f.h / 2) / bx.h, f.w / 2 / bx.w, f.h / 2 / bx.h];
    };

    function refresh() {
      if (!frame) frame = requestAnimationFrame(tick);
    }

    let renderer = createRenderer(canvas, slides, refresh);

    /** which one is on screen: the canvas when it has a picture to draw, the DOM picture otherwise */
    function sync(drawn: number) {
      if (!openDone.current || closing.current) return;
      if (drawn > 0) {
        if (!live.current) {
          live.current = true;
          canvas.style.visibility = "visible";
          showStill(null);
        }
      } else if (!tween && !drag) {
        if (live.current) {
          live.current = false;
          canvas.style.visibility = "hidden";
        }
        showStill(selected);
      }
    }

    function tick(now: number) {
      frame = 0;
      const dt = clamp((now - last) / 1000, 0.001, 0.05);
      last = now;
      const before = position;
      if (drag && renderer && !motion.matches) {
        const offset = position - target;
        const decay = Math.exp(-20 * dt);
        const travel = (velocity + 20 * offset) * dt;
        position = target + (offset + travel) * decay;
        velocity = (velocity - 20 * travel) * decay;
        if (Math.abs(target - position) < 0.0001 && Math.abs(velocity) < 0.001) {
          position = target;
          velocity = 0;
        }
      } else if (tween) {
        const t = !renderer || motion.matches || tween.length <= 0 ? 1 : clamp((now - tween.start) / tween.length, 0, 1);
        let ease = t * t * (3 - 2 * t);
        if (tween.momentum !== null) {
          const slope = 1 - tween.momentum;
          ease = (1 - (1 + 7 * t * slope) * Math.exp(-7 * t)) / (1 - (1 + 7 * slope) * Math.exp(-7));
        }
        position = tween.from + (tween.to - tween.from) * ease;
        velocity += ((position - before) / dt - velocity) * (1 - Math.exp(-dt / 0.035));
        if (t === 1) {
          selected = position = target = at(tween.to);
          tween = null;
          velocity = 0;
        }
      }

      const width = host.clientWidth;
      const height = host.clientHeight;
      let drawn: Drawn = 0;
      if (width && height && renderer) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2400000 / (width * height)));
        const w = Math.round(width * dpr);
        const h = Math.round(height * dpr);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        drawn = renderer.draw(position, velocity, pointerY, { radius: RADIUS * dpr, rectOf }, at);
      }
      sync(drawn);

      if (tween || (drag && renderer && !motion.matches && (position !== target || Math.abs(velocity) > 0.001)) || drawn === 2) refresh();
    }

    function animate(to: number, release: boolean) {
      const lead = target - position;
      target = to;
      const next = at(target);
      const distance = Math.min(1, Math.abs(target - position));
      const length = DURATION * (release ? 800 : 1000 * Math.sqrt(distance));
      tween = {
        from: position,
        to: target,
        start: performance.now(),
        length: position === target ? 0 : length,
        momentum: release && distance > 0 ? clamp((1.38 * lead) / (target - position), 0, 1) : null,
      };
      if (next !== selected) {
        selected = next;
        setCur(next);
      }
      refresh();
    }

    function go(step: number) {
      if (N < 2 || drag || closing.current || !openDone.current) return;
      pointerY = 0.5;
      const next = (tween?.to ?? selected) + step;
      if (Math.abs(next - position) > 2) return;
      animate(next, false);
    }

    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0 || N < 2 || closing.current || !openDone.current) return;
      if ((e.target as Element).closest("button, [data-lb-ui]")) return;
      const bounds = host.getBoundingClientRect();
      host.setPointerCapture(e.pointerId);
      host.style.cursor = "grabbing";
      drag = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, dy: 0, axis: "", origin: position, time: e.timeStamp, speed: 0, bounds, touch: e.pointerType !== "mouse" };
      tween = null;
      velocity = 0;
      target = position;
      pointerY = clamp((e.clientY - bounds.top) / bounds.height, 0, 1);
    }

    function move(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return;
      const dxp = e.clientX - drag.x0;
      const dyp = e.clientY - drag.y0;
      drag.dy = dyp;
      if (!drag.axis && Math.max(Math.abs(dxp), Math.abs(dyp)) > 8) drag.axis = Math.abs(dxp) > Math.abs(dyp) ? "x" : "y";
      if (drag.axis !== "x") return; // vertical: (phones) a swipe down closes – the strip stays where it is
      const { bounds, origin, x } = drag;
      const delta = (x - e.clientX) / bounds.width;
      const next = clamp(origin + delta, Math.ceil(origin) - 1, Math.floor(origin) + 1);
      const speed = ((next - target) * 1000) / Math.max(8, e.timeStamp - drag.time);
      drag.speed = 0.4 * drag.speed + 0.6 * speed;
      drag.time = e.timeStamp;
      pointerY = clamp((e.clientY - bounds.top) / bounds.height, 0, 1);
      target = next;
      refresh();
    }

    function up(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return;
      const { origin, speed, time, axis, dy, touch } = drag;
      drag = null;
      host.style.cursor = N > 1 ? "grab" : "";
      if (axis === "y" && touch && e.type === "pointerup" && dy > 110) {
        closeRef.current();
        return;
      }
      const delta = target - origin;
      const flick = e.timeStamp - time < 100 && Math.abs(speed) > 0.55 && Math.abs(delta) > 0.025;
      const advance = e.type === "pointerup" && (Math.abs(delta) > 0.15 || flick);
      const to = advance ? (delta > 0 ? Math.floor(origin) + 1 : Math.ceil(origin) - 1) : Math.round(origin);
      animate(to, true);
    }

    function lost(event: Event) {
      event.preventDefault();
      renderer?.dispose();
      renderer = null;
      live.current = false;
      canvas.style.visibility = "hidden";
      refresh();
    }

    function restored() {
      renderer = createRenderer(canvas, slides, refresh);
      refresh();
    }

    /** closing: stop whatever is moving and land exactly on the picture we are heading to */
    function settle() {
      if (drag) {
        try {
          host.releasePointerCapture(drag.id);
        } catch {
          /* already released */
        }
        drag = null;
      }
      tween = null;
      velocity = 0;
      position = target = selected;
      return selected;
    }

    controls.current = { go, refresh, settle };
    const observer = new ResizeObserver(refresh);
    observer.observe(host);
    host.addEventListener("pointerdown", down);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerup", up);
    host.addEventListener("pointercancel", up);
    host.addEventListener("lostpointercapture", up);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    refresh();
    return () => {
      controls.current = null;
      observer.disconnect();
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerup", up);
      host.removeEventListener("pointercancel", up);
      host.removeEventListener("lostpointercapture", up);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      cancelAnimationFrame(frame);
      renderer?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlist, N, startIndex]);

  /* keyboard (Esc closes ONLY the lightbox) + wheel */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        closeRef.current();
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        if (!e.repeat) controls.current?.go(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!e.repeat) controls.current?.go(-1);
      }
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
      controls.current?.go(d > 0 ? 1 : -1);
    };
    el?.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKey, true);
      el?.removeEventListener("wheel", onWheel);
    };
  }, []);

  /* geometry for the arrows (they sit on the vertical middle of the picture area) */
  const stage = stageOf(box, isDesktop);
  const arrow = Math.round(clamp(box.h * 0.075, 34, 48));
  const arrowTop = stage.padT + stage.maxH / 2 - arrow / 2;
  const arrowSide = Math.max(10, box.w * 0.024);

  return createPortal(
    <div
      ref={rootRef}
      data-work-portal
      data-lightbox
      role="dialog"
      aria-label="Project gallery"
      aria-roledescription="carousel"
      className="fixed z-[55] overflow-hidden select-none"
      style={{
        left: box.l,
        top: box.t,
        width: box.w,
        height: box.h,
        borderRadius: isDesktop ? 16 : 0,
        touchAction: "none",
        cursor: N > 1 ? "grab" : undefined,
      }}
    >
      <style>{`
        .lb-arrow{position:absolute;display:grid;place-items:center;border:0;border-radius:9999px;padding:0;cursor:pointer;color:#333;background:linear-gradient(#fff,#eee);box-shadow:0 2px 4px #0002,0 1px 1px #0001;-webkit-tap-highlight-color:transparent}
        .lb-arrow::before{content:"";position:absolute;left:50%;top:50%;width:max(44px,100%);height:max(44px,100%);transform:translate(-50%,-50%)}
        @media (hover:hover){.lb-arrow:hover{transform:scale(1.05)}}
        .lb-arrow:active{transform:scale(.96)}
      `}</style>

      <div ref={backRef} style={{ position: "absolute", inset: 0, background: "#050505", opacity: 0 }} />

      {/* the liquid carousel (hidden until the grow animation has finished and its first frame is ready) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        style={{ visibility: "hidden" }}
      />

      {/* plain pictures: the one that grows out of / shrinks back into the gallery, and the fallback without WebGL2 */}
      {blocks.map((b, i) => {
        const f = fitBlock(b, box, isDesktop);
        return (
          <div
            key={i}
            ref={(el) => {
              stillEls.current[i] = el;
            }}
            aria-hidden="true"
            style={{ position: "absolute", left: f.l, top: f.t, width: f.w, height: f.h, borderRadius: RADIUS, overflow: "hidden", background: "#111", visibility: "hidden", pointerEvents: "none" }}
          >
            <img src={b.type === "video" ? posterOf(b.src) : b.src} alt="" decoding="async" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          </div>
        );
      })}

      <span style={srOnly} aria-live="polite" aria-atomic="true">
        {cur + 1} of {N}
      </span>

      {/* round arrows from the reference (replace the old PREV / NEXT words) */}
      {N > 1 &&
        ([-1, 1] as const).map((step) => (
          <button
            key={step}
            type="button"
            data-lb-ui
            data-cursor=""
            className="lb-arrow"
            aria-label={step < 0 ? "Previous picture" : "Next picture"}
            onClick={() => controls.current?.go(step)}
            style={{
              top: arrowTop,
              width: arrow,
              height: arrow,
              ...(step < 0 ? { left: arrowSide } : { right: arrowSide }),
              opacity: barOn ? 1 : 0,
              pointerEvents: barOn ? "auto" : "none",
              transition: `opacity ${barOn ? 450 : 200}ms ${SMOOTH}, transform 200ms ${SMOOTH}`,
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              style={{ transform: step < 0 ? "rotate(180deg)" : undefined }}
            >
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </button>
        ))}

      {/* bottom bar — counter · CLOSE (desktop and phones) */}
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
        <span />
        <button type="button" data-cursor="" onClick={close} style={{ ...lbBtn, justifySelf: "end" }}>
          Close
        </button>
      </div>
    </div>,
    document.body,
  );
}
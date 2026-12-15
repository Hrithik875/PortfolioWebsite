"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ScrambleText from "./ScrambleText";
import { ACCENT, type GalleryBlock, type Project } from "./Projects";

/**
 * ProjectDetail — opened from WorkSection.
 *
 * OPEN   The cover is already full-bleed, so the hero is the SAME picture in the SAME place: the dark veil
 *        lifts quickly (picture brightens) while the picture eases OUT of its zoom; the titles (owned by
 *        WorkSection) fade away; the info panel cross-fades in over the clock half – the title rises out of a
 *        mask and every line of text resolves character by character in random order (accent flash).
 * CLOSE  everything plays backwards (picture zooms back in, veil + titles return), then this component unmounts
 *        and the carousel is exactly as left.
 * NEXT   the next project's picture grows out of the NEXT block straight to the full panel (no trip back to the
 *        carousel). Meanwhile the current texts sink away, the info panel stays in place and only changes colour,
 *        then the new title rises and the new texts resolve. This component stays mounted for the whole trip –
 *        only its `project` prop changes.
 *
 * The info panel always takes its HEIGHT (and corner radius) from the work panel and its LEFT / WIDTH from the
 * clock panel, and it follows the light / dark theme (colours are inverted in dark mode).
 */

const MONO = 'var(--font-mono, ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace)';
const EASE = "cubic-bezier(.16,1,.3,1)";
const SMOOTH = "cubic-bezier(.4,0,.2,1)";
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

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

/* ───────────────────────── pieces ───────────────────────── */

function Hero({ project, geo, shown, closing, startShade }: { project: Project; geo: CoverGeo; shown: boolean; closing: boolean; startShade: number }) {
  return (
    <div data-cursor="FOCUS" style={{ position: "relative", height: "100cqh", overflow: "hidden", flex: "none" }}>
      {/* same cover-sized picture as the carousel: rests at `zoom`, eases out to 1 when opened, back in on close */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: project.image ? `url(${project.image})` : project.gradient,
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
    </div>
  );
}

/** text rises out of a mask (used for the big title) */
function Rise({ show, delay = 0, children }: { show: boolean; delay?: number; children: React.ReactNode }) {
  return (
    <span style={{ display: "block", overflow: "hidden", paddingBottom: "0.16em", marginBottom: "-0.16em" }}>
      <span
        style={{
          display: "block",
          transform: show ? "translate3d(0,0,0)" : "translate3d(0,112%,0)",
          transition: show ? `transform 1000ms ${EASE} ${delay}ms` : `transform 300ms ${SMOOTH}`,
          willChange: "transform",
        }}
      >
        {children}
      </span>
    </span>
  );
}

function Block({ b, desktop }: { b: GalleryBlock; desktop: boolean }) {
  const img: React.CSSProperties = {
    backgroundImage: b.src ? `url(${b.src})` : b.bg,
    backgroundSize: "cover",
    backgroundPosition: "center",
    aspectRatio: String(b.ratio),
  };
  if (!desktop) {
    return (
      <div style={{ background: b.frame, padding: b.pad ? "4%" : 0, borderRadius: 8, overflow: "hidden" }}>
        <div data-cursor="FOCUS" style={{ ...img, borderRadius: 8 }} />
      </div>
    );
  }
  return (
    <div style={{ background: b.frame ?? "transparent", padding: b.pad ?? 0 }}>
      <div data-cursor="FOCUS" style={img} />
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

type PanelRect = { l: number; t: number; w: number; h: number; r: string };
type Morph = { W: number; H: number; cx: number; cy: number; s: number; ix: number; iy: number; project: Project };

export default function ProjectDetail({ project, next, isDesktop, leftWidth, geo, onCloseStart, onClose, onNext }: Props) {
  const [shown, setShown] = useState(false);
  const [closing, setClosing] = useState(false);
  const [leaving, setLeaving] = useState(false); // NEXT is travelling
  const [textShown, setTextShown] = useState(false); // drives every text reveal in the info panel
  const [morph, setMorph] = useState<Morph | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const morphRef = useRef<HTMLDivElement>(null);
  const lastId = useRef(project.id);
  const [sheet, setSheet] = useState(false);
  const [dark, setDark] = useState(false);
  const busy = useRef(false);
  const startShade = useRef(geo.shade).current;
  const [panel, setPanel] = useState<PanelRect | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLDivElement>(null);
  const nextTextRef = useRef<HTMLDivElement>(null);
  const nextImgRef = useRef<HTMLDivElement>(null);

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
    };
  }, []);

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
    window.setTimeout(onClose, 1000);
  }, [onClose, onCloseStart]);

  const requestNext = useCallback(() => {
    if (busy.current) return;
    const wrap = wrapRef.current;
    const box = nextImgRef.current?.parentElement;
    if (!wrap || !box) return;
    busy.current = true;
    const wb = wrap.getBoundingClientRect();
    const r = box.getBoundingClientRect();
    const W = wb.width;
    const H = wb.height;
    // the picture is a W×H cover layer: scale + crop it so it covers exactly the NEXT picture box
    const s = Math.max(r.width / W, r.height / H);
    setLeaving(true);
    setTextShown(false); // current texts sink away / fade while the picture grows
    setMorph({
      W,
      H,
      s,
      cx: r.left - wb.left + r.width / 2 - W / 2,
      cy: r.top - wb.top + r.height / 2 - H / 2,
      ix: Math.max(0, (W - r.width / s) / 2),
      iy: Math.max(0, (H - r.height / s) / 2),
      project: next,
    });
  }, [next]);

  /* run the zoom, then hand over to the new project (this component stays mounted) */
  useLayoutEffect(() => {
    const el = morphRef.current;
    if (!morph || !el) return;
    const a = el.animate(
      [
        { transform: `translate3d(${morph.cx}px,${morph.cy}px,0) scale(${morph.s})`, clipPath: `inset(${morph.iy}px ${morph.ix}px)` },
        { transform: "translate3d(0,0,0) scale(1)", clipPath: "inset(0px 0px)" },
      ],
      { duration: 900, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" },
    );
    a.onfinish = () => onNext();
    return () => a.cancel();
  }, [morph, onNext]);

  /* the project prop changed (after NEXT): reset the scroller, drop the morph layer, then reveal the new texts */
  useLayoutEffect(() => {
    if (lastId.current === project.id) return;
    lastId.current = project.id;
    const sc = scrollerRef.current;
    if (sc) sc.scrollTop = 0;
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
    }, 420);
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      clearTimeout(t);
    };
  }, [project.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (sheet) setSheet(false);
      else requestClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet, requestClose]);

  /* NEXT block parallax + (desktop) smoothed wheel */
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

    let cleanup = () => {};
    if (isDesktop) {
      let target = el.scrollTop;
      let cur = target;
      let running = false;
      let raf = 0;
      let last = 0;
      const tick = (now: number) => {
        const dt = Math.min(0.05, (now - (last || now)) / 1000);
        last = now;
        cur += (target - cur) * (1 - Math.exp(-dt * 7.5)); // frame-rate independent smoothing
        if (Math.abs(target - cur) < 0.4) {
          cur = target;
          running = false;
        }
        el.scrollTop = cur;
        if (running) raf = requestAnimationFrame(tick);
      };
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        if (busy.current) return;
        const max = el.scrollHeight - el.clientHeight;
        if (!running) {
          cur = el.scrollTop;
          target = cur;
        }
        target = clamp(target + e.deltaY * (e.deltaMode === 1 ? 40 : 1), 0, max);
        if (!running) {
          running = true;
          last = 0;
          raf = requestAnimationFrame(tick);
        }
      };
      el.addEventListener("wheel", onWheel, { passive: false });
      cleanup = () => {
        el.removeEventListener("wheel", onWheel);
        cancelAnimationFrame(raf);
      };
    }
    return () => {
      el.removeEventListener("scroll", parallax);
      cleanup();
    };
  }, [isDesktop]);

  const rows: [string, string][] = [
    ["INFO", project.description],
    ["YEAR", project.year],
    ["CATEGORY", project.category],
    ["CLIENT", project.client],
    ["INDUSTRY", project.industry],
  ];
  const pal = Palette(project, dark);

  /* ───────── desktop info panel: cross-fades in over the clock half ───────── */
  const leftPanel =
    isDesktop && typeof document !== "undefined"
      ? createPortal(
          <div
            data-work-portal
            className="fixed z-[44] overflow-hidden"
            style={{
              ...(panel
                ? { left: panel.l, top: panel.t, width: panel.w, height: panel.h, borderRadius: panel.r }
                : { left: 0, top: 0, bottom: 0, width: leftWidth, borderRadius: 16 }),
              backgroundColor: pal.bg,
              color: pal.fg,
              clipPath: "inset(0 round 16px)",
              opacity: shown ? 1 : 0,
              transition: `opacity ${shown ? 520 : 460}ms ${SMOOTH}, background-color 600ms ${SMOOTH}, color 600ms ${SMOOTH}`,
              pointerEvents: shown ? "auto" : "none",
            }}
          >
            <h1
              className="absolute left-[52px] right-[52px] top-[82px] m-0 font-semibold"
              style={{ fontSize: "clamp(44px,4.1vw,78px)", lineHeight: 1.05, letterSpacing: "-0.045em" }}
            >
              <Rise show={textShown} delay={leaving ? 0 : 260}>
                {project.title}
              </Rise>
            </h1>
            <dl className="absolute left-[52px] right-[52px] m-0" style={{ top: "30%" }}>
              {rows.map(([k, v], i) => (
                <div key={k} className="relative grid py-[14px]" style={{ gridTemplateColumns: "44% 1fr" }}>
                  {i > 0 && (
                    <span
                      className="absolute left-0 top-0 h-px w-full"
                      style={{
                        background: pal.line,
                        transformOrigin: "0 50%",
                        transform: textShown ? "scaleX(1)" : "scaleX(0)",
                        transition: textShown ? `transform 1100ms ${EASE} ${420 + i * 90}ms` : "transform 300ms ease",
                      }}
                    />
                  )}
                  <dt style={{ fontFamily: MONO, fontSize: 11, letterSpacing: "0.06em", color: pal.mute }}>
                    <ScrambleText text={k} run={textShown} delay={420 + i * 90} duration={380} />
                  </dt>
                  <dd className="m-0" style={{ fontSize: 14, lineHeight: 1.45, letterSpacing: "-0.01em" }}>
                    <ScrambleText text={v} run={textShown} delay={520 + i * 110} duration={i === 0 ? 1100 : 520} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>,
          document.body,
        )
      : null;

  const blocks = project.gallery.slice(1); // block 0 is the cover, shown as the hero

  return (
    <>
      {leftPanel}
      <div ref={wrapRef} className="absolute inset-0 z-30" style={{ pointerEvents: closing || leaving ? "none" : "auto" }}>
        <div
          ref={scrollerRef}
          data-scroller
          className="detail-scroll absolute inset-0 overflow-y-auto overflow-x-hidden"
          style={
            {
              background: "#1b1b1b",
              containerType: "size",
              overscrollBehavior: "contain",
              touchAction: "pan-y",
              display: "flex",
              flexDirection: "column",
            } as React.CSSProperties
          }
        >
          <Hero project={project} geo={geo} shown={shown} closing={closing} startShade={startShade} />

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: isDesktop ? 0 : 8,
              padding: isDesktop ? 0 : "8px 16px",
              flex: "none",
            }}
          >
            {blocks.map((b, i) => (
              <Block key={i} b={b} desktop={isDesktop} />
            ))}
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
                <div ref={nextImgRef} style={{ aspectRatio: "1.35", backgroundImage: next.image ? `url(${next.image})` : next.gradient, backgroundSize: "cover", backgroundPosition: "center", willChange: "transform" }} />
              </div>
              <div
                className="flex justify-between"
                style={{ marginTop: 10, fontFamily: MONO, fontSize: 10, letterSpacing: "0.06em", color: "rgba(244,236,230,.55)" }}
              >
                <span>{next.year}</span>
                <span>NEXT PROJECT</span>
                <span>{next.category.toUpperCase()}</span>
              </div>
              <div style={{ marginTop: 14, fontSize: isDesktop ? 28 : 22, fontWeight: 600, letterSpacing: "-0.03em" }}>{next.title}</div>
            </button>
          </div>
        </div>

        {/* NEXT: the next picture grows out of its block to the whole panel */}
        {morph && (
          <div
            ref={morphRef}
            className="pointer-events-none absolute left-0 top-0"
            style={{
              zIndex: 25,
              width: morph.W,
              height: morph.H,
              backgroundImage: morph.project.image ? `url(${morph.project.image})` : morph.project.gradient,
              backgroundSize: "cover",
              backgroundPosition: "center",
              transform: `translate3d(${morph.cx}px,${morph.cy}px,0) scale(${morph.s})`,
              clipPath: `inset(${morph.iy}px ${morph.ix}px)`,
              willChange: "transform, clip-path",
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
              opacity: shown ? 1 : 0,
              transition: `opacity 500ms ease ${shown ? 700 : 0}ms`,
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
                opacity: shown && !sheet ? 1 : 0,
                pointerEvents: shown && !sheet ? "auto" : "none",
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
                opacity: shown && !sheet ? 1 : 0,
                pointerEvents: shown && !sheet ? "auto" : "none",
                transition: `opacity ${shown ? 500 : 300}ms ease ${shown && !sheet ? 600 : 0}ms`,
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
              {rows.map(([k, v], i) => (
                <div key={k} style={{ padding: "16px 0", borderTop: i > 0 ? `1px solid ${pal.sheetLine}` : 0 }}>
                  <div style={{ fontFamily: MONO, fontSize: 11, letterSpacing: "0.06em", color: pal.mute, marginBottom: 8 }}>{k}</div>
                  <div style={{ fontSize: 14, lineHeight: 1.5 }}>
                    <ScrambleText text={v} run={sheet} delay={150 + i * 90} duration={i === 0 ? 700 : 380} />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
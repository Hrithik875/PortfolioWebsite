/**
 * Shared by IdeasPanel and ProjectDetail: where the LEFT half of the Work page is, what theme it is in, and how to turn
 * its rectangle into numbers that BOTH fixed panels (the red IDEAS panel and the project info panel on top of it) snap
 * to identically.
 *
 * The left half is the grid cell in app/work/page.tsx that carries the class `work-left`. (Older pages that still render
 * the clock panel keep working: `.rc-panel` is the fallback anchor.)
 */

export const LEFT_PANEL_SELECTOR = ".work-left";

export function findLeftPanel(): HTMLElement | null {
  return document.querySelector<HTMLElement>(LEFT_PANEL_SELECTOR) ?? document.querySelector<HTMLElement>(".rc-panel:not(.rc-fs)");
}

/**
 * Two position:fixed boxes that are stacked must have EXACTLY the same edges, in device pixels. With fractional css
 * values (41% of the viewport minus the gaps) the box on its own compositing layer (the info panel has will-change)
 * and the box under it round differently, and a hairline of the lower one shows along the edge. Snapping all four
 * edges to whole device pixels makes that impossible.
 */
export function snapRect(r: { l: number; t: number; w: number; h: number }) {
  const dpr = window.devicePixelRatio || 1;
  const s = (v: number) => Math.round(v * dpr) / dpr;
  const l = s(r.l);
  const t = s(r.t);
  return { l, t, w: s(r.l + r.w) - l, h: s(r.t + r.h) - t };
}

/* ───────────────────────── theme ───────────────────────── */

const lum = (css: string) => {
  const m = css.match(/[\d.]+/g);
  if (!m || m.length < 3) return null;
  const [r, g, b] = m.map(Number);
  const a = m[3] !== undefined ? Number(m[3]) : 1;
  if (a < 0.5) return null;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

const hexLum = (v: string) => {
  const h = v.trim().replace("#", "");
  if (!/^[0-9a-f]{3}$|^[0-9a-f]{6}$/i.test(h)) return null;
  const f = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(f, 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};

/**
 * Dark / light theme. In order: the clock panel's colour (if a page still has one) → the page background (body, html)
 * → the --background variable → "dark" / "light" hints on <html> / <body> → the OS setting.
 */
export function detectDark(anchor?: Element | null) {
  const layers: (Element | null)[] = [anchor && anchor.classList.contains("rc-panel") ? anchor : null, document.body, document.documentElement];
  for (const el of layers) {
    if (!el) continue;
    const l = lum(getComputedStyle(el).backgroundColor);
    if (l !== null) return l < 0.5;
  }
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--background");
  const hl = bg ? hexLum(bg) : null;
  if (hl !== null) return hl < 0.5;
  const root = document.documentElement;
  const hint = `${root.className} ${root.getAttribute("data-theme") ?? ""} ${document.body.className}`.toLowerCase();
  if (/\bdark\b/.test(hint)) return true;
  if (/\blight\b/.test(hint)) return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}
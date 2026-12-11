export type FontCssVar = "--font-sans";

declare global {
  interface Window {
    __fontsReady?: boolean;
  }
}

const DEFAULT_FALLBACK = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

/**
 * Resolves the first computed font family name from --font-sans on :root.
 * Never hardcode "Nohemi" in JS/canvas strings, because next/font hashes family names.
 */
export function getFontFamily(cssVar: FontCssVar = "--font-sans"): string {
  if (typeof document === "undefined") {
    return DEFAULT_FALLBACK;
  }
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(cssVar)
    .trim();
  if (!raw) {
    return DEFAULT_FALLBACK;
  }
  const first = raw.split(",")[0]?.trim();
  return first || DEFAULT_FALLBACK;
}

/**
 * Resolves once FontGate has verified all Nohemi weights (400-800) are loaded
 * (or after the 5s safety timeout). SSR-safe: resolves immediately on the server.
 */
export function whenFontsReady(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }
  if (window.__fontsReady || document.documentElement.dataset.fonts === "ready") {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const onReady = () => {
      window.removeEventListener("fonts:ready", onReady);
      resolve();
    };
    window.addEventListener("fonts:ready", onReady, { once: true });
    if (window.__fontsReady || document.documentElement.dataset.fonts === "ready") {
      window.removeEventListener("fonts:ready", onReady);
      resolve();
    }
  });
}

import localFont from "next/font/local";

/**
 * Nohemi (static weights 200, 300, 400, 500, 600, 700, 800, normal style only).
 * Single font family across the entire site.
 * - Digits are NOT tabular; aligned/live numbers must wrap each digit in a fixed-width cell (0.66em).
 * - No italic faces; em/i/cite/address use weight 600 normal.
 * - No arrow glyphs; use inline SVGs instead of text arrows.
 */
export const nohemi = localFont({
  src: [
    {
      path: "../fonts/nohemi/Nohemi-ExtraLight.woff",
      weight: "200",
      style: "normal",
    },
    {
      path: "../fonts/nohemi/Nohemi-Light.woff2",
      weight: "300",
      style: "normal",
    },
    {
      path: "../fonts/nohemi/Nohemi-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../fonts/nohemi/Nohemi-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../fonts/nohemi/Nohemi-SemiBold.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../fonts/nohemi/Nohemi-Bold.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "../fonts/nohemi/Nohemi-ExtraBold.woff2",
      weight: "800",
      style: "normal",
    },
  ],
  variable: "--font-sans",
  display: "block",
  preload: true,
  fallback: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
  adjustFontFallback: false,
});

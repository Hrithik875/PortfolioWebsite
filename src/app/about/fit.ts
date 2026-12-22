import { useEffect, useState, type CSSProperties } from "react";

// limits for a card, as % of the outer box width (the box is 133 tall)
const MAX_W = 68;
const MAX_H = 100;
const FALLBACK = 3 / 4; // used until an image has loaded

// reads each image's real width / height
export function useRatios(slides: string[]) {
  const [ratios, setRatios] = useState<number[]>([]);

  useEffect(() => {
    let live = true;
    slides.forEach((bg, k) => {
      const url = bg.split('"')[1];
      if (!url) return;
      const img = new window.Image();
      img.onload = () =>
        live &&
        setRatios((r) => {
          const next = [...r];
          next[k] = img.naturalWidth / img.naturalHeight;
          return next;
        });
      img.src = url;
    });
    return () => {
      live = false;
    };
  }, [slides]);

  return ratios;
}

// sizes every card and spaces them with an equal gap, whatever their widths
export function fit(ratios: number[], n: number, i: number, gap: number, sideScale = 1) {
  const half = Math.floor(n / 2);
  const size = (o: number) => {
    const k = (i + o + n) % n;
    const r = ratios[k] ?? FALLBACK;
    const w = Math.min(MAX_W, MAX_H * r);
    return { k, w, h: w / r, seen: o === 0 ? w : w * sideScale };
  };
  const cards: { o: number; jump: boolean; style: CSSProperties }[] = [];

  const place = (o: number, x: number) => {
    const { k, w, h } = size(o);
    cards[k] = {
      o,
      // just wrapped from far left to far right: move it instantly
      jump: o === n - 1 - half,
      style: {
        width: `${w}cqw`,
        height: `${h}cqw`,
        marginLeft: `${-w / 2}cqw`,
        marginTop: `${-h / 2}cqw`,
        "--x": `${x}cqw`,
      } as CSSProperties,
    };
  };

  place(0, 0);
  for (let o = 1, x = 0; o <= n - 1 - half; o++) {
    x += (size(o - 1).seen + size(o).seen) / 2 + gap;
    place(o, x);
  }
  for (let o = -1, x = 0; o >= -half; o--) {
    x -= (size(o + 1).seen + size(o).seen) / 2 + gap;
    place(o, x);
  }
  return cards;
}
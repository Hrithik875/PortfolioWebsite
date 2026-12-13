import { CanvasTexture, SRGBColorSpace } from "three";

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
const cards = new Map<string, { texture: CanvasTexture; paint: () => void }>();

export function getCardTexture(key: string, draw: Draw) {
  const hit = cards.get(key);
  if (hit) return hit.texture;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 384; // match the card's current aspect ratio
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;

  const paint = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    draw(ctx, canvas.width, canvas.height);
    texture.needsUpdate = true;
  };
  paint();
  canvas.addEventListener("contextrestored", paint);
  cards.set(key, { texture, paint });
  return texture;
}

export const repaintCards = () => cards.forEach((c) => c.paint());

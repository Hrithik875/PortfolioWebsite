"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useThree } from "@react-three/fiber";

const shots = new Map<string, () => string | null>();

let menuPaused = false;
const listeners = new Set<() => void>();

export function setMenuPaused(paused: boolean) {
  if (menuPaused === paused) return;
  menuPaused = paused;
  listeners.forEach((fn) => fn());
}

export function useMenuPaused() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => menuPaused,
    () => false
  );
}

export function SnapshotRegistrar({ name }: { name: string }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    shots.set(name, () => {
      const { gl, scene, camera } = get();
      if (gl.getContext().isContextLost()) return null;
      gl.render(scene, camera); // must be in the same task as toDataURL
      return gl.domElement.toDataURL("image/webp", 0.8);
    });
    return () => {
      shots.delete(name);
    };
  }, [name, get]);
  return null;
}

export const takeSnapshot = (name: string) => shots.get(name)?.() ?? null;

export function getCurrent3DSection() {
  const mid = window.innerHeight / 2;
  for (const el of document.querySelectorAll<HTMLElement>("[data-preview]")) {
    const { top, bottom } = el.getBoundingClientRect();
    if (top <= mid && bottom >= mid) return el.dataset.preview!;
  }
  return null;
}

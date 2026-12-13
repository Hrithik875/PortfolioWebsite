"use client";

import { useSyncExternalStore } from "react";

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

let undo: (() => void) | null = null;

export function freezePage() {
  if (undo) return;
  const html = document.documentElement;
  const shell = document.getElementById("page-shell");
  const content = document.getElementById("page-content");
  if (!shell || !content) return;

  const y = window.scrollY;
  const sticky = [...content.querySelectorAll<HTMLElement>("*")]
    .filter((el) => getComputedStyle(el).position === "sticky")
    .map((el) => ({ el, top: el.getBoundingClientRect().top, css: el.style.cssText }));
  const saved = [html, shell, content].map((el) => ({ el, css: el.style.cssText }));

  html.style.minHeight = `${html.scrollHeight}px`;
  html.style.overflow = "hidden";
  Object.assign(shell.style, {
    position: "fixed",
    top: "0",
    left: "0",
    width: "100%",
    height: `${window.innerHeight}px`,
    overflow: "clip",
  });
  Object.assign(content.style, {
    position: "relative",
    top: `${-y}px`,
  });
  for (const { el, top } of sticky) {
    el.style.position = "relative";
    el.style.top = "0px";
    el.style.top = `${top - el.getBoundingClientRect().top}px`;
  }

  undo = () => {
    [...saved, ...sticky].forEach(({ el, css }) => {
      el.style.cssText = css;
    });
    window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
    undo = null;
  };
}

export function unfreezePage() {
  undo?.();
}

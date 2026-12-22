"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import "./PageTransition.css";

// `ready` is false while a new page is still sliding in. Start entrance animations when it is true.
const ENTRANCE_DELAY = 650; // ms after the glide starts; lower = text animates earlier
const PageTransitionContext = createContext({ ready: true, navigate: (_href: string) => {} });
export const usePageTransition = () => useContext(PageTransitionContext);

export function PageTransition({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(true);
  const pathname = usePathname();
  const swapped = useRef<(() => void) | null>(null);
  const current = useRef<ViewTransition | null>(null);

  const navigate = useCallback((href: string) => {
    const url = new URL(href, window.location.href);
    const next = url.pathname + url.search + url.hash;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || reduced || url.pathname === window.location.pathname) {
      router.push(next);
      return;
    }
    current.current?.skipTransition(); // rapid clicks: latest wins
    const root = document.documentElement;
    root.dataset.pageVt = "";
    const transition = document.startViewTransition(
      () =>
        new Promise<void>((resolve) => {
          const failsafe = window.setTimeout(resolve, 2500);
          swapped.current = () => {
            window.clearTimeout(failsafe);
            resolve();
          };
          flushSync(() => setReady(false)); // the old page is already captured here
          router.push(next);
        })
    );
    current.current = transition;
    const release = () => {
      if (current.current === transition) setReady(true);
    };
    transition.ready.then(() => window.setTimeout(release, ENTRANCE_DELAY), () => {}); // rejects when skipped
    transition.finished.finally(() => {
      release();
      if (current.current === transition) delete root.dataset.pageVt;
    });
  }, [router]);

  // The new route has rendered: give it a moment to set its entrance start states.
  // (A timeout, because animation frames are paused at this point.)
  useEffect(() => {
    const done = swapped.current;
    if (!done) return;
    swapped.current = null;
    window.setTimeout(done, 60);
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.hasAttribute("download") || (a.target && a.target !== "_self")) return;
      if (a.closest("[data-menu-open]")) return;
      const url = new URL(a.href);
      if (url.origin !== window.location.origin) return; // external, mailto:, tel:
      if (url.pathname === window.location.pathname) return; // same page and anchors
      if (/\.[a-z0-9]+$/i.test(url.pathname)) return; // files
      e.preventDefault();
      navigate(a.href);
    };
    document.addEventListener("click", onClick, true); // before next/link
    return () => document.removeEventListener("click", onClick, true);
  }, [navigate]);

  return (
    <PageTransitionContext.Provider value={{ ready, navigate }}>
      {children}
    </PageTransitionContext.Provider>
  );
}

export default PageTransition;
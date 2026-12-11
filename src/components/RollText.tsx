"use client";

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  type ComponentProps,
  type CSSProperties,
} from "react";
import Link from "next/link";
import { gsap } from "gsap";

/* ------------------------------------------------------------------ */
/*  Tuning                                                             */
/* ------------------------------------------------------------------ */
const DURATION = 0.5;       // s, one letter travelling the full distance
const MIN_DURATION = 0.18;  // s, shortest return when a letter is barely moved
const STAGGER = 0.022;      // s between letters, left -> right
const MAX_TOTAL_STAGGER = 0.3; // s, caps long labels
const EASE = "power3.inOut";
const HOVER_INTENT = 0.05;  // s the cursor must rest before the roll starts

/* Only these elements can ever trigger the effect (never headings / p / span) */
const HOST_SELECTOR = "a, button, [role='button']";

type RollTextProps = {
  children: string;
  className?: string;
};

/**
 * Per-letter roll for LINK and BUTTON labels only.
 * Must be rendered inside <a>, <Link>, <button> or [role="button"];
 * anywhere else it renders static text and does nothing.
 *
 * - hover in  -> letters roll up, left to right
 * - hover out -> every letter returns from wherever it currently is
 *                (leaving mid-roll reverses, it never finishes the roll)
 * - touch tap -> rolls once, then rolls back
 */
export default function RollText({ children, className = "" }: RollTextProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const words = useMemo(() => children.split(" "), [children]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(hover: none), (pointer: coarse)").matches) return;

    const host = root.closest(HOST_SELECTOR) as HTMLElement | null;
    if (!host) return; // not inside a link/button -> stay static

    const inners = Array.from(root.querySelectorAll<HTMLElement>(".rt-c > span"));
    if (!inners.length) return;

    const step = Math.min(STAGGER, MAX_TOTAL_STAGGER / Math.max(inners.length - 1, 1));

    let intent: gsap.core.Tween | null = null;

    // Send every letter to `target` (-100 = rolled, 0 = rest) from where it is NOW.
    const roll = (target: 0 | -100) => {
      inners.forEach((el, i) => {
        const current = gsap.getProperty(el, "yPercent") as number;
        const distance = Math.abs(target - current) / 100; // 0..1
        gsap.killTweensOf(el);
        if (distance === 0) return;
        gsap.to(el, {
          yPercent: target,
          duration: Math.max(MIN_DURATION, DURATION * distance),
          delay: i * step,
          ease: EASE,
          overwrite: true,
        });
      });
    };

    const enter = () => {
      intent?.kill();
      intent = gsap.delayedCall(HOVER_INTENT, () => roll(-100));
    };

    const leave = () => {
      intent?.kill(); // quick fly-over: the roll never even started
      roll(0);
    };

    /* mouse + pen */
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType !== "touch") enter();
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== "touch") leave();
    };

    /* keyboard */
    const onFocusIn = () => {
      if (host.matches(":focus-visible")) enter();
    };
    const onFocusOut = () => leave();

    host.addEventListener("pointerenter", onEnter);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("focusin", onFocusIn);
    host.addEventListener("focusout", onFocusOut);

    return () => {
      host.removeEventListener("pointerenter", onEnter);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("focusin", onFocusIn);
      host.removeEventListener("focusout", onFocusOut);
      intent?.kill();
      gsap.killTweensOf(inners);
      gsap.set(inners, { clearProps: "transform" });
    };
  }, [children]);

  return (
    <span ref={rootRef} className={`rt ${className}`} aria-label={children}>
      {words.map((word, wi) => (
        <Fragment key={wi}>
          <span className="rt-w" aria-hidden="true">
            {Array.from(word).map((ch, ci) => (
              <span key={ci} className="rt-c">
                <span data-c={ch}>{ch}</span>
              </span>
            ))}
          </span>
          {wi < words.length - 1 && " "}
        </Fragment>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Convenience wrappers (string label only)                           */
/* ------------------------------------------------------------------ */
type RollLinkProps = Omit<ComponentProps<typeof Link>, "children"> & { children: string };

export function RollLink({ children, ...props }: RollLinkProps) {
  return (
    <Link {...props}>
      <RollText>{children}</RollText>
    </Link>
  );
}

type RollButtonProps = Omit<ComponentProps<"button">, "children"> & { children: string };

export function RollButton({ children, ...props }: RollButtonProps) {
  return (
    <button {...props}>
      <RollText>{children}</RollText>
    </button>
  );
}
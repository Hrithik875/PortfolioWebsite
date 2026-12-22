"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { m, MotionValue, useReducedMotion, useScroll, useTransform, Variants } from "framer-motion";
import { PROFILE } from "@/data/portfolio-data";
import RollText from "./RollText";

const NOHEMI = "var(--font-nohemi, 'Nohemi'), 'Nohemi', sans-serif";
const EASE = [0.23, 1, 0.32, 1] as const;

const group: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.07 } } };
const rise: Variants = {
  hidden: { y: "110%" },
  shown: { y: "0%", transition: { duration: 0.8, ease: EASE } },
};

function Line({ children }: { children: React.ReactNode }) {
  return (
    <span className="block overflow-hidden pb-[0.12em] -mb-[0.12em]">
      <m.span variants={rise} className="block">{children}</m.span>
    </span>
  );
}

/** Heading line that slides down out of its mask, driven by scroll position. */
function ScrollLine({ children, y }: { children: React.ReactNode; y: MotionValue<string> | string }) {
  return (
    <span className="block overflow-hidden -my-[0.15em]">
      {/* Padding sits on the moving element so tall letters stay inside what gets repainted. */}
      <m.span style={{ y }} className="block py-[0.15em] will-change-transform">{children}</m.span>
    </span>
  );
}

export function ClosingSection() {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [idea, setIdea] = useState("");
  const [empty, setEmpty] = useState(false);
  const still = useReducedMotion();

  // 0 when the heading enters from the bottom, 1 when it is 35% from the top.
  const { scrollYProgress } = useScroll({ target: headingRef, offset: ["start end", "start 0.35"] });
  const slide = useTransform(scrollYProgress, [0, 1], ["-100%", "0%"]);
  const headingY = still ? "0%" : slide;

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const text = idea.trim();
    if (!text) {
      setEmpty(true);
      inputRef.current?.focus();
      return;
    }
    window.location.href = `mailto:${PROFILE.email}?subject=${encodeURIComponent(
      "Something I'm curious about"
    )}&body=${encodeURIComponent(text)}`;
  };

  return (
    <section
      id="your-turn"
      aria-labelledby="your-turn-title"
      style={{ fontFamily: NOHEMI }}
      className="relative w-full min-h-[100svh] flex flex-col bg-[rgb(var(--about-rgb))] text-[color:var(--text-primary)]"
    >
      <m.div
        variants={group}
        initial={still ? false : "hidden"}
        whileInView="shown"
        viewport={{ once: true, amount: 0.4 }}
        className="flex-1 flex flex-col justify-center px-5 md:px-12 lg:px-20 pt-24 pb-14"
      >
        <p className="text-xl md:text-3xl opacity-60 mb-4 md:mb-6">
          <Line>Enough about me.</Line>
        </p>
        <h2
          ref={headingRef}
          id="your-turn-title"
          className="font-extrabold tracking-[-0.03em] leading-[0.92] text-[clamp(52px,11vw,176px)]"
        >
          <ScrollLine y={headingY}>What are you</ScrollLine>
          <ScrollLine y={headingY}><span className="text-[#d20c0c]">curious</span> about?</ScrollLine>
        </h2>

        <form onSubmit={send} noValidate className="mt-12 md:mt-16 w-full max-w-4xl">
          <label htmlFor="curiosity" className="sr-only">What are you curious about?</label>
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-6">
            <input
              ref={inputRef}
              id="curiosity"
              value={idea}
              onChange={(e) => { setIdea(e.target.value); setEmpty(false); }}
              placeholder="An idea, a question…"
              autoComplete="off"
              maxLength={500}
              aria-invalid={empty}
              aria-describedby="curiosity-note"
              className="min-w-0 flex-1 bg-transparent rounded-none border-0 border-b-2 border-current/40 focus:border-[#d20c0c] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d20c0c] py-3 text-2xl md:text-4xl caret-[#d20c0c] placeholder:text-current/50 transition-colors duration-200"
            />
            <button
              type="submit"
              className="min-h-14 px-8 rounded-full bg-[#d20c0c] text-white text-lg font-semibold cursor-pointer transition-transform duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
            >
              <RollText>Send it my way</RollText>
            </button>
          </div>
          <p id="curiosity-note" aria-live="polite" className="mt-3 text-sm opacity-70">
            {empty ? "Type a few words first, then send." : "Opens a draft in your email app."}
          </p>
        </form>

        <Link
          href="/work"
          className="mt-10 self-start text-lg md:text-xl underline underline-offset-8 decoration-[#d20c0c] decoration-2 hover:decoration-current transition-colors duration-200"
        >
          Or see where my curiosity led
        </Link>
      </m.div>

    </section>
  );
}
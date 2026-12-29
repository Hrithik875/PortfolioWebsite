"use client";

import React, { useCallback, useLayoutEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { m, Variants, useScroll, useTransform } from "framer-motion";
import { PROFILE } from "@/data/portfolio-data";
import { useIntro } from "@/context/IntroContext";
import RollText from "@/components/RollText";
import { getLenis } from "@/components/LenisProvider";

/**
 * Nohemi only. If your project exposes Nohemi through a different CSS
 * variable / class, change this one constant.
 */
const NOHEMI = "var(--font-nohemi, 'Nohemi'), 'Nohemi', sans-serif";

const NAV_LINKS = [
  // column 1
  { name: "Home", href: "/" },
  { name: "Work", href: "/work" },
  { name: "Experience", href: "/experience" },
  // column 2
  { name: "About", href: "/about" },
  { name: "Resume (PDF)", href: "/resume" },
  { name: "Contact", href: "/contact" },
];

const BRAND = "HRITHIK.";

/* ---------- animation variants ---------- */
const EASE = [0.16, 1, 0.3, 1] as const;

const stagger: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

const riseIn: Variants = {
  hidden: { y: 40, opacity: 0 },
  visible: { y: 0, opacity: 1, transition: { duration: 1, ease: EASE } },
};

const wordStagger: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05, delayChildren: 0.1 } },
};

const letterRise: Variants = {
  hidden: { y: "105%" },
  visible: { y: "0%", transition: { duration: 1.1, ease: EASE } },
};

const textEntry: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.04 } },
};

const textEntryChar: Variants = {
  hidden: { y: "100%" },
  visible: { y: "0%", transition: { duration: 0.65, ease: EASE } },
};

function EntryLine({ text }: { text: string }) {
  return (
    <span className="block overflow-hidden" aria-hidden="true">
      <m.span variants={textEntry} className="inline-block">
        {Array.from(text).map((char, index) => (
          <m.span key={`${char}-${index}`} variants={textEntryChar} className="inline-block">
            {char === " " ? "\u00a0" : char}
          </m.span>
        ))}
      </m.span>
    </span>
  );
}

/* ---------- small pieces ---------- */
const linkClass =
  "inline-block uppercase text-[13px] md:text-[clamp(14px,1.15vw,19px)] leading-[1.45] font-normal text-[color:var(--text-primary)]";

function ColumnTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="uppercase font-semibold text-[15px] md:text-[clamp(15px,1.2vw,19px)] leading-none tracking-tight text-[color:var(--text-primary)] mb-8 md:mb-12">
      {children}
    </h3>
  );
}

function FooterContent() {
  const footerRef = useRef<HTMLElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);

  /* background parallax tied to scroll */
  const { scrollYProgress } = useScroll({
    target: footerRef,
    offset: ["start end", "end end"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ["-12%", "0%"]);

  /* fit the giant word edge-to-edge (like the reference).
     The word is measured ONCE at a reference size; afterwards every resize
     is plain arithmetic (no layout reads, no resize-observer feedback loop). */
  const baseW = useRef(0);
  const lastW = useRef(0);

  const apply = useCallback(() => {
    const wrap = wrapRef.current;
    const word = wordRef.current;
    if (!wrap || !word || !baseW.current) return;
    const target = wrap.clientWidth;
    if (!target || target === lastW.current) return;
    lastW.current = target;
    word.style.fontSize = `${(100 * target) / baseW.current}px`;
  }, []);

  const measure = useCallback(() => {
    const word = wordRef.current;
    if (!word) return;
    word.style.fontSize = "100px";
    baseW.current = word.getBoundingClientRect().width;
    lastW.current = 0;
    apply();
  }, [apply]);

  useLayoutEffect(() => {
    measure();
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) measure();
    });
    // only react to WIDTH changes (mobile URL-bar show/hide changes height only)
    let prevW = wrapRef.current?.clientWidth ?? 0;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (w === prevW) return;
      prevW = w;
      apply();
    });
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [measure, apply]);

  /* scroll to top – uses Lenis when present, native smooth otherwise */
  const scrollToTop = () => {
    const lenis = getLenis();
    if (lenis && typeof lenis.scrollTo === "function") {
      lenis.scrollTo(0, { duration: 1.6 });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <footer
      ref={footerRef}
      style={{ fontFamily: NOHEMI }}
      className="relative z-[1] w-full overflow-hidden flex flex-col justify-between md:min-h-[100svh] bg-[rgb(var(--about-rgb))] text-[color:var(--text-primary)]"
    >
      {/* Background image (desktop / mobile) with parallax */}
      <m.div
        aria-hidden
        style={{ y: bgY, willChange: "transform" }}
        className="absolute inset-x-0 top-0 h-[115%] pointer-events-none transform-gpu"
      >
        <Image
          src="/images/footer_d.png"
          alt=""
          fill
          sizes="100vw"
          unoptimized
          className="hidden md:block object-cover object-center"
        />
        <Image
          src="/images/footer_m.webp"
          alt=""
          fill
          sizes="100vw"
          unoptimized
          className="md:hidden object-cover object-center"
        />
      </m.div>

      <div className="relative z-[1] flex flex-1 flex-col justify-between px-5 md:px-6 pt-8 md:pt-10">
        {/* ===== Back to top (in flow on mobile, floating on desktop) ===== */}
        <div className="flex justify-end mt-6 md:mt-0 md:absolute md:right-6 md:top-[calc(2.5rem+clamp(48px,12vh,128px))] md:z-[2]">
          <m.button
            variants={riseIn}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false, amount: 0.15 }}
            type="button"
            onClick={scrollToTop}
            aria-label="Back to top"
            className="group shrink-0 flex items-center justify-center overflow-hidden w-[46px] h-[92px] md:w-[48px] md:h-[96px] rounded-2xl bg-[color:var(--text-primary)] text-[rgb(var(--about-rgb))] cursor-pointer"
          >
            <span className="relative block w-8 h-8 overflow-hidden">
              <ArrowUp
                size={32}
                strokeWidth={1.2}
                className="absolute inset-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-full"
              />
              <ArrowUp
                size={32}
                strokeWidth={1.2}
                className="absolute inset-0 translate-y-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0"
              />
            </span>
          </m.button>
        </div>

        {/* ===== Middle: info columns ===== */}
        <m.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.2 }}
          className="grid grid-cols-1 lg:grid-cols-[36fr_36fr_28fr] gap-12 lg:gap-0 lg:items-end mt-12 md:my-auto md:py-6 mb-8 md:mb-0"
        >
          {/* Tagline (sits on the same row as the link lists) */}
          <m.div variants={riseIn} className="lg:pr-4">
            <h2 aria-label="I turn ideas into things that matter." className=" font-semibold leading-[0.95] tracking-[-0.02em] text-[44px] sm:text-[48px] md:text-[clamp(32px,3.9vw,72px)] lg:translate-y-[0em]">
              <EntryLine text="I turn ideas into" />
              <span className="block opacity-60">
                <EntryLine text="things that matter." />
              </span>
            </h2>
          </m.div>

          {/* Navigation (2 columns × 3 links) */}
          <m.div variants={riseIn} className="lg:pl-[3vw]">
            <ColumnTitle>Navigation</ColumnTitle>
            <ul className="grid grid-flow-col grid-rows-3 auto-cols-max gap-x-8 md:gap-x-10 lg:gap-x-[clamp(24px,2.4vw,40px)] max-md:grid-flow-row max-md:grid-rows-none max-md:grid-cols-2 max-md:auto-cols-auto">
              {NAV_LINKS.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className={linkClass}>
                    <RollText>{link.name}</RollText>
                  </Link>
                </li>
              ))}
            </ul>
          </m.div>

          {/* Follow */}
          <m.div variants={riseIn}>
            <ColumnTitle>Follow</ColumnTitle>
            <ul className="grid grid-cols-1 gap-0">
              <li>
                <a
                  href={PROFILE.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${linkClass} inline-flex items-center gap-1`}
                >
                  <RollText>LinkedIn</RollText>
                  <ArrowUpRight size="0.8em" className="shrink-0 -translate-y-[0.22em]" />
                </a>
              </li>
              <li>
                <a
                  href={PROFILE.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${linkClass} inline-flex items-center gap-1`}
                >
                  <RollText>GitHub</RollText>
                  <ArrowUpRight size="0.8em" className="shrink-0 -translate-y-[0.22em]" />
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${PROFILE.email}`}
                  className={`${linkClass} break-all`}
                >
                  <RollText>{PROFILE.email}</RollText>
                </a>
              </li>
            </ul>
          </m.div>
        </m.div>

        {/* ===== Giant word ===== */}
        <div ref={wrapRef} className="w-full overflow-hidden">
          <m.div
            ref={wordRef}
            variants={wordStagger}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false, amount: 0.2 }}
            style={{ fontWeight: 800 }}
            className="inline-flex flex-nowrap whitespace-nowrap leading-[0.8] tracking-[-0.02em] uppercase select-none pointer-events-none text-[color:var(--text-primary)]"
          >
            <span className="sr-only">Hrithik</span>
            {BRAND.split("").map((char, i) => (
              <span
                key={i}
                aria-hidden
                className="inline-block overflow-hidden pt-[0.06em] pb-[0.04em]"
              >
                <m.span variants={letterRise} className="inline-block">
                  {char}
                </m.span>
              </span>
            ))}
          </m.div>
        </div>

        {/* ===== Bottom bar ===== */}
        <m.div
          variants={riseIn}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.1 }}
          className="mt-4 mb-3 md:mb-4 rounded-[14px] border border-[color:var(--text-primary)] px-4 md:px-7 py-3 md:py-4 flex flex-row items-center justify-between gap-3 md:gap-6"
        >
          <div className="flex items-center">
            <span className="uppercase font-normal whitespace-nowrap text-lg md:text-[clamp(22px,2.2vw,34px)] leading-none">
              ©{new Date().getFullYear()} Hrithik
            </span>
          </div>

          <div className="uppercase flex items-center gap-2 leading-none whitespace-nowrap text-[13px] md:text-[clamp(15px,1.3vw,20px)]">
            <Link href="/resume" className="inline-block">
              <RollText>Resume</RollText>
            </Link>
            <span aria-hidden>–</span>
            <Link href="/contact" className="inline-block">
              <RollText>Contact</RollText>
            </Link>
          </div>
        </m.div>
      </div>
    </footer>
  );
}

export function Footer() {
  const { introDone } = useIntro();
  const pathname = usePathname();
  if (!introDone || pathname?.startsWith("/work")) return null;
  return <FooterContent />;
}
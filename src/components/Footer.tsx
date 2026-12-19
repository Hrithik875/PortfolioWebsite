"use client";

import React, { useCallback, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { m, Variants, useScroll, useTransform } from "framer-motion";
import { PROFILE } from "@/data/portfolio-data";
import { useIntro } from "@/context/IntroContext";
import RollText from "@/components/RollText";

/**
 * Nohemi only. If your project exposes Nohemi through a different CSS
 * variable / class, change this one constant.
 */
const NOHEMI = "var(--font-nohemi, 'Nohemi'), 'Nohemi', sans-serif";

const NAV_LINKS = [
  // column 1
  { name: "Home", href: "/" },
  { name: "Work", href: "/work" },
  { name: "Research", href: "/research" },
  { name: "Experience", href: "/experience" },
  // column 2
  { name: "Leadership", href: "/leadership" },
  { name: "About", href: "/about" },
  { name: "Resume (PDF)", href: "/resume" },
  { name: "Contact", href: "/contact" },
  // column 3
  { name: "Build (AI/ML Systems)", href: "/work?lens=Build" },
  { name: "Ship (Platforms & Web)", href: "/work?lens=Ship" },
  { name: "Investigate (Research)", href: "/research" },
  { name: "Lead (Community)", href: "/leadership" },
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

const lineReveal: Variants = {
  hidden: { y: "110%" },
  visible: { y: "0%", transition: { duration: 1, ease: EASE } },
};

/* ---------- small pieces ---------- */
const linkClass =
  "inline-block uppercase text-[13px] md:text-[clamp(14px,1.15vw,19px)] leading-[1.45] font-normal text-[color:var(--text-primary)]";

function ColumnTitle({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="uppercase font-semibold text-[15px] md:text-[clamp(15px,1.2vw,19px)] leading-none tracking-tight text-[color:var(--text-primary)] mb-8 md:mb-12">
      {children}
    </h4>
  );
}

function FooterContent() {
  const footerRef = useRef<HTMLElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLHeadingElement>(null);

  /* background parallax tied to scroll */
  const { scrollYProgress } = useScroll({
    target: footerRef,
    offset: ["start end", "end end"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ["-12%", "0%"]);

  /* fit the giant word edge-to-edge (like the reference) */
  const fit = useCallback(() => {
    const wrap = wrapRef.current;
    const word = wordRef.current;
    if (!wrap || !word) return;
    word.style.fontSize = "100px";
    const w = word.getBoundingClientRect().width;
    if (w > 0) word.style.fontSize = `${(100 * wrap.clientWidth) / w}px`;
  }, []);

  useLayoutEffect(() => {
    fit();
    const ro = new ResizeObserver(fit);
    if (wrapRef.current) ro.observe(wrapRef.current);
    document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, [fit]);

  /* scroll to top – uses Lenis when present, native smooth otherwise */
  const scrollToTop = () => {
    const lenis = (window as unknown as {
      lenis?: { scrollTo: (t: number, o?: object) => void };
    }).lenis;
    if (lenis) lenis.scrollTo(0, { duration: 1.6 });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer
      ref={footerRef}
      style={{ fontFamily: NOHEMI }}
      className="relative z-[1] w-full overflow-hidden flex flex-col justify-between md:min-h-screen bg-[rgb(var(--about-rgb))] text-[color:var(--text-primary)]"
    >
      {/* Background image (desktop / mobile) with parallax */}
      <m.div
        aria-hidden
        style={{ y: bgY }}
        className="absolute inset-x-0 top-0 h-[115%] pointer-events-none"
      >
        <div className="hidden md:block absolute inset-0 bg-[url('/images/footer_d.png')] bg-cover bg-center bg-no-repeat" />
        <div className="md:hidden absolute inset-0 bg-[url('/images/footer_m.webp')] bg-cover bg-center bg-no-repeat" />
      </m.div>

      <div className="relative z-[1] flex flex-1 flex-col justify-between px-5 md:px-6 pt-8 md:pt-10">
        {/* ===== Top: tagline + back to top ===== */}
        <m.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.15 }}
          className="flex items-start justify-between gap-6"
        >
          <h2 className="uppercase font-semibold leading-[0.95] tracking-[-0.02em] text-[clamp(30px,3.6vw,56px)]">
            <span className="block overflow-hidden">
              <m.span variants={lineReveal} className="block">
                I build AI systems
              </m.span>
            </span>
            <span className="block overflow-hidden">
              <m.span variants={lineReveal} className="block opacity-60">
                you can inspect.
              </m.span>
            </span>
          </h2>

          <m.button
            variants={riseIn}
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
        </m.div>

        {/* ===== Middle: info columns ===== */}
        <m.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.2 }}
          className="grid grid-cols-1 lg:grid-cols-[31fr_49fr_20fr] gap-12 lg:gap-0 mt-20 md:mt-32 mb-12 md:mb-16"
        >
          {/* About */}
          <m.div variants={riseIn} className="lg:pr-10">
            <ColumnTitle>Hrithik</ColumnTitle>
            <p className="uppercase text-[13px] md:text-[clamp(14px,1.15vw,19px)] leading-[1.45] max-w-[22rem] text-[color:var(--text-primary)]">
              Retrieval, streaming ML, and deterministic evaluation with
              verifiable receipts for every number.
            </p>
          </m.div>

          {/* Navigation (3 columns × 4 links) */}
          <m.div variants={riseIn}>
            <ColumnTitle>Navigation</ColumnTitle>
            <ul className="grid grid-flow-col grid-rows-4 auto-cols-max gap-x-8 md:gap-x-10 lg:gap-x-[clamp(24px,2.4vw,40px)] max-md:grid-flow-row max-md:grid-rows-none max-md:grid-cols-2 max-md:auto-cols-auto">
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
                  <ArrowUpRight size={14} />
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
                  <ArrowUpRight size={14} />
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
          <m.h1
            ref={wordRef}
            aria-label="Hrithik"
            variants={wordStagger}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false, amount: 0.2 }}
            style={{ fontWeight: 800 }}
            className="inline-flex flex-nowrap whitespace-nowrap leading-[0.8] tracking-[-0.02em] uppercase select-none pointer-events-none text-[color:var(--text-primary)]"
          >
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
          </m.h1>
        </div>

        {/* ===== Bottom bar ===== */}
        <m.div
          variants={riseIn}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.5 }}
          className="mt-4 mb-3 md:mb-4 rounded-[14px] border border-[color:var(--text-primary)] px-4 md:px-7 py-3 md:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-6"
        >
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <span className="uppercase font-normal text-xl md:text-[clamp(22px,2.2vw,34px)] leading-none">
              ©{new Date().getFullYear()} Hrithik
            </span>
            <span className="uppercase text-[11px] md:text-[13px] opacity-80">
              Receipts on every claim
            </span>
          </div>

          <div className="uppercase flex items-center gap-2 text-sm md:text-[clamp(15px,1.3vw,20px)]">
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
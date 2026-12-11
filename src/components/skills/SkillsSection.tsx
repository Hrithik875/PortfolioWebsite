"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import FlowingMenu, { type FlowingMenuItem } from "./FlowingMenu";

export const SKILL_ITEMS: FlowingMenuItem[] = [
  {
    text: "Programming",
    images: [
      "/images/skills/programming/python.webp",
      "/images/skills/programming/typescript.webp",
      "/images/skills/programming/javascript.webp",
      "/images/skills/programming/cpp.webp",
      "/images/skills/programming/java.webp",
      "/images/skills/programming/sql.webp",
    ],
  },
  {
    text: "Machine Learning",
    images: [
      "/images/skills/machinelearning/pytorch.webp",
      "/images/skills/machinelearning/tensorflow.webp",
      "/images/skills/machinelearning/scikitlearn.webp",
      "/images/skills/machinelearning/numpy.webp",
      "/images/skills/machinelearning/pandas.webp",
      "/images/skills/machinelearning/matplotlib.webp",
      "/images/skills/machinelearning/seaborn.webp",
      "/images/skills/machinelearning/xgboost.webp",
      "/images/skills/machinelearning/mlflow.webp",
    ],
  },
  {
    text: "Generative AI",
    images: [
      "/images/skills/generativeai/openai.webp",
      "/images/skills/generativeai/groq.webp",
      "/images/skills/generativeai/langchain.webp",
      "/images/skills/generativeai/ollama.webp",
      "/images/skills/generativeai/huggingface.webp",
    ],
  },
  {
    text: "Web & Backend",
    images: [
      "/images/skills/webbackend/react.webp",
      "/images/skills/webbackend/nextjs.webp",
      "/images/skills/webbackend/nodejs.webp",
      "/images/skills/webbackend/fastapi.webp",
      "/images/skills/webbackend/flask.webp",
      "/images/skills/webbackend/tailwindcss.webp",
      "/images/skills/webbackend/framermotion.webp",
      "/images/skills/webbackend/vite.webp",
      "/images/skills/webbackend/html.webp",
      "/images/skills/webbackend/css.webp",
      "/images/skills/webbackend/shopify.webp",
    ],
  },
  {
    text: "Data & Databases",
    images: [
      "/images/skills/database/postgresql.webp",
      "/images/skills/database/mongodb.webp",
      "/images/skills/database/mysql.webp",
      "/images/skills/database/redis.webp",
      "/images/skills/database/qdrant.webp",
      "/images/skills/database/supabase.webp",
    ],
  },
  {
    text: "UI/UX Design",
    images: [
      "/images/skills/uiux/figma.webp",
      "/images/skills/uiux/framer.webp",
      "/images/skills/uiux/photoshop.webp",
      "/images/skills/uiux/canva.webp",
    ],
  },
  {
    text: "Engineering & DevOps",
    images: [
      "/images/skills/engineeringanddevops/docker.webp",
      "/images/skills/engineeringanddevops/aws.webp",
      "/images/skills/engineeringanddevops/git.webp",
      "/images/skills/engineeringanddevops/github.webp",
      "/images/skills/engineeringanddevops/githubactions.webp",
      "/images/skills/engineeringanddevops/cloudflare.webp",
      "/images/skills/engineeringanddevops/vercel.webp",
      "/images/skills/engineeringanddevops/apachekafka.webp",
      "/images/skills/engineeringanddevops/apachespark.webp",
      "/images/skills/engineeringanddevops/vscode.webp",
    ],
  },
];

const useIsoLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

const prefersReduced = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

// Colour / family only. Sizes, weights and spacing live in globals.css.
const headlineStyle: CSSProperties = {
  fontFamily: "var(--font-sans-stack)",
  color: "rgb(var(--about-fg, 241, 241, 241))",
  margin: 0,
  textAlign: "left",
};

const italicAccentStyle: CSSProperties = {
  fontFamily: "var(--font-sans-stack)",
  fontStyle: "italic",
  fontWeight: 600,
  fontSize: "1.05em",
  lineHeight: 1,
  letterSpacing: "-0.01em",
  color: "#d20c0c",
};

const paragraphStyle: CSSProperties = {
  fontFamily: "var(--font-sans-stack)",
  fontWeight: 480,
  color: "rgb(var(--about-fg, 241, 241, 241))",
  margin: 0,
};

interface WatchItem {
  /** Static (never transformed) element that is observed. */
  watch: HTMLElement;
  /** Element that gets the data-in attribute, which CSS turns into a transition. */
  target: HTMLElement;
  /**
   * Bottom inset of the viewport used for the trigger. "-30%" means: fire when the
   * element's top has travelled 30% of the screen up from the bottom edge.
   */
  inset: string;
  onShow?: () => void;
}

export function SkillsSection({ className = "" }: { className?: string }) {
  const ruleRef = useRef<HTMLDivElement>(null);
  const headingAnchorRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const paraAnchorRef = useRef<HTMLDivElement>(null);
  const paraRef = useRef<HTMLParagraphElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Flips to true once and never goes back, so the menu intro plays a single time.
  const [triggerMenuIntro, setTriggerMenuIntro] = useState(false);

  useIsoLayoutEffect(() => {
    const rule = ruleRef.current;
    const headingAnchor = headingAnchorRef.current;
    const heading = headingRef.current;
    const paraAnchor = paraAnchorRef.current;
    const para = paraRef.current;
    const slot = slotRef.current;
    const panel = panelRef.current;
    if (!rule || !headingAnchor || !heading || !paraAnchor || !para || !slot || !panel) {
      return;
    }

    // Reduced motion: CSS shows everything immediately (see globals.css).
    if (prefersReduced()) {
      setTriggerMenuIntro(true);
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      [rule, heading, para, panel].forEach(el => el.setAttribute("data-in", ""));
      setTriggerMenuIntro(true);
      return;
    }

    const items: WatchItem[] = [
      { watch: rule, target: rule, inset: "-8%" },
      { watch: headingAnchor, target: heading, inset: "-14%" },
      { watch: paraAnchor, target: para, inset: "-12%" },
      // The menu starts later (when it is clearly on screen) so its intro is actually seen.
      { watch: slot, target: panel, inset: "-30%", onShow: () => setTriggerMenuIntro(true) },
    ];

    const observers: IntersectionObserver[] = [];

    // PLAY: one observer per item (each has its own trigger line). No per-frame work at all.
    items.forEach(item => {
      const io = new IntersectionObserver(
        entries => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              item.target.setAttribute("data-in", "");
              item.onShow?.();
            }
          }
        },
        { rootMargin: `0px 0px ${item.inset} 0px`, threshold: 0 }
      );
      io.observe(item.watch);
      observers.push(io);
    });

    // RESET: only once an element is completely below the viewport, so the reset can never be seen
    // and the reveal replays next time it enters. Nothing happens when it leaves through the top.
    const byWatch = new Map<Element, HTMLElement>(items.map(i => [i.watch, i.target]));
    const resetIO = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          const viewportH = entry.rootBounds?.height ?? window.innerHeight;
          if (!entry.isIntersecting && entry.boundingClientRect.top > viewportH * 0.5) {
            byWatch.get(entry.target)?.removeAttribute("data-in");
          }
        }
      },
      { rootMargin: "0px", threshold: 0 }
    );
    items.forEach(i => resetIO.observe(i.watch));
    observers.push(resetIO);

    return () => observers.forEach(o => o.disconnect());
  }, []);

  return (
    <section id="skills" className={`skills-section ${className}`}>
      {/* Hairline divider: draws in as the section arrives, linking it to the section above */}
      <div ref={ruleRef} className="skills-rule" aria-hidden="true" />

      <div className="skills-layout">
        {/* ── LEFT: heading + paragraph ── */}
        <div className="skills-left-panel">
          <div ref={headingAnchorRef} className="skills-heading-clip">
            <h2
              ref={headingRef}
              style={headlineStyle}
              className="skills-heading sk-rise"
            >
              My <em style={italicAccentStyle}>Playground</em>
            </h2>
          </div>

          <div ref={paraAnchorRef} className="skills-para-clip">
            <p
              ref={paraRef}
              style={paragraphStyle}
              className="skills-paragraph sk-rise"
            >
              A collection of tools, technologies, and ideas I use to turn
              problems into practical solutions and concepts into meaningful
              experiences.
            </p>
          </div>
        </div>

        {/* ── RIGHT: static slot (observed) + animated panel ── */}
        <div ref={slotRef} className="skills-right-slot">
          <div ref={panelRef} className="skills-right-panel">
            <FlowingMenu
              items={SKILL_ITEMS}
              speed={60}
              stretch={0.6}
              magnet={0.25}
              followCursor={0.4}
              direction="left"
              duration={0.5}
              bandInset={0}
              bandRadius={0}
              carryContent={false}
              dividers
              dimInactive={false}
              align="center"
              showIndex={false}
              showArrow={false}
              imageShape="pill"
              imageLayout="group"
              intro
              triggerIntro={triggerMenuIntro}
              touchIntroSweep="once"
              ariaLabel="Skills"
              textColor="var(--text-primary)"
              bgColor="var(--background)"
              marqueeBgColor="var(--text-primary)"
              marqueeTextColor="var(--background)"
              borderColor="var(--border)"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export default SkillsSection;
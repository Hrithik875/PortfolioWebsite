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

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
// Ease-out: content becomes visible quickly, then settles. This is what removes the "blank" feeling.
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

interface Reveal {
  /** Element that is NOT transformed, so measuring it never feeds back into the animation. */
  anchor: HTMLElement;
  /** Element that receives the --p custom property (0 -> 1). */
  target: HTMLElement;
  /** Progress starts when anchor.top reaches this fraction of the viewport height (1 = bottom edge). */
  start: number;
  /** Progress completes after the anchor has travelled this fraction of the viewport height. */
  span: number;
  last: number;
}

// Typography that is colour/family only. Sizes, weights and spacing live in globals.css.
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

export function SkillsSection({ className = "" }: { className?: string }) {
  const sectionRef = useRef<HTMLElement>(null);
  const ruleRef = useRef<HTMLDivElement>(null);
  const headingAnchorRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const paraAnchorRef = useRef<HTMLDivElement>(null);
  const paraRef = useRef<HTMLParagraphElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Flips to true once and never goes back, so the menu text intro plays a single time.
  const [triggerMenuIntro, setTriggerMenuIntro] = useState(false);

  useIsoLayoutEffect(() => {
    const section = sectionRef.current;
    const rule = ruleRef.current;
    const headingAnchor = headingAnchorRef.current;
    const heading = headingRef.current;
    const paraAnchor = paraAnchorRef.current;
    const para = paraRef.current;
    const slot = slotRef.current;
    const panel = panelRef.current;
    if (!section || !rule || !headingAnchor || !heading || !paraAnchor || !para || !slot || !panel) {
      return;
    }

    // Reduced motion: CSS already shows everything (see globals.css). Just let the menu text appear.
    if (prefersReduced()) {
      setTriggerMenuIntro(true);
      return;
    }

    const reveals: Reveal[] = [
      // Hairline divider draws in first: visually ties this section to the one above.
      { anchor: rule, target: rule, start: 1.0, span: 0.3, last: -1 },
      { anchor: headingAnchor, target: heading, start: 0.94, span: 0.3, last: -1 },
      { anchor: paraAnchor, target: para, start: 0.92, span: 0.3, last: -1 },
      { anchor: slot, target: panel, start: 0.97, span: 0.42, last: -1 },
    ];
    const panelReveal = reveals[3];
    let introFired = false;

    const update = () => {
      const vh = window.innerHeight;
      for (const r of reveals) {
        const top = r.anchor.getBoundingClientRect().top;
        const p = easeOut(clamp01((vh * r.start - top) / (vh * r.span)));
        // Skip tiny changes to avoid needless style recalculation, but always write the end states.
        if (p !== r.last && (Math.abs(p - r.last) > 0.0008 || p === 0 || p === 1)) {
          r.target.style.setProperty("--p", p.toFixed(4));
          r.last = p;
        }
      }
      // Menu row text plays the moment the panel starts entering (not after a delay).
      if (!introFired && panelReveal.last > 0.06) {
        introFired = true;
        setTriggerMenuIntro(true);
      }
    };

    // Set the correct state before the first paint (no flash, correct on reload / jump links).
    update();

    // Run a rAF loop only while the section is near the viewport. Reading position every frame keeps
    // us in lockstep with Lenis, with no dependency on window.__lenis existing.
    let raf = 0;
    let near = true;
    const loop = () => {
      update();
      raf = near ? requestAnimationFrame(loop) : 0;
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        if (near) {
          if (!raf) raf = requestAnimationFrame(loop);
        } else {
          update(); // settle at the correct end state (0 if far below, 1 if far above)
        }
      },
      { rootMargin: "60% 0px 60% 0px" }
    );
    io.observe(section);

    window.addEventListener("resize", update, { passive: true });

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <section
      id="skills"
      ref={sectionRef}
      className={`skills-section ${className}`}
    >
      {/* Hairline divider: draws in as the section arrives */}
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

        {/* ── RIGHT: static slot (measured) + animated panel ── */}
        <div ref={slotRef} className="skills-right-slot">
          <div
            ref={panelRef}
            className="skills-right-panel"
            style={{
              // Vertical page scrolling stays native over the menu.
              touchAction: "pan-y",
              WebkitTapHighlightColor: "transparent",
            }}
          >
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
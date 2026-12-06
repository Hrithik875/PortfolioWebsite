"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { SplitText } from "gsap/SplitText";
import { useIntro } from "@/context/IntroContext";
import { useTheme } from "@/components/ThemeProvider";
// import { IntroHeroSvg } from "./IntroHeroSvg";
import { useHeroScroll } from "./useHeroScroll";
import NeonReveal, { type NeonRevealHandle } from "@/components/NeonReveal";
import HalftoneReveal, { type HalftoneRevealHandle } from "@/components/HalftoneReveal/HalftoneReveal";
import "./IntroReveal.css";

const emptySubscribe = () => () => {};

export function IntroReveal() {
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const halftoneRef = useRef<HalftoneRevealHandle>(null);
  const neonRef = useRef<NeonRevealHandle>(null);
  const cardTitle2SplitRef = useRef<SplitText | null>(null);
  const { introDone, setIntroDone, shouldRunIntro } = useIntro();
  const [isFinished, setIsFinished] = useState(() => {
    if (typeof window !== "undefined" && window.location.search.includes("test_intro=1")) {
      return false;
    }
    return introDone || !shouldRunIntro;
  });
  const [neonAutoPlay] = useState(isFinished);

  const { resolvedTheme } = useTheme();

  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const currentTheme = useSyncExternalStore(
    (onStoreChange) => {
      if (typeof document === "undefined") return () => {};
      const observer = new MutationObserver(onStoreChange);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
      return () => observer.disconnect();
    },
    () => {
      if (typeof document !== "undefined") {
        return document.documentElement.getAttribute("data-theme") || resolvedTheme || "dark";
      }
      return "dark";
    },
    () => "dark"
  );

  const isLight = isHydrated && currentTheme === "light";
  const paperColor = isLight ? "#f4f4f4" : "#0a0a0a";

  useEffect(() => {
    const isTestMode =
      typeof window !== "undefined" && window.location.search.includes("test_intro=1");

    // If intro is not supposed to run or is already done, mark finished immediately
    if (!isTestMode && (introDone || !shouldRunIntro || isFinished)) {
      if (!isFinished) {
        queueMicrotask(() => setIsFinished(true));
      }
      return;
    }

    // In test mode, if isFinished was true, reset it to re-mount the preloader
    if (isTestMode && isFinished) {
      cardTitle2SplitRef.current?.revert();
      cardTitle2SplitRef.current = null;
      queueMicrotask(() => setIsFinished(false));
      return;
    }

    // Respect prefers-reduced-motion
    if (
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      queueMicrotask(() => {
        setIntroDone(true);
        setIsFinished(true);
      });
      halftoneRef.current?.startIntro();
      return;
    }

    let isCancelled = false;
    let gsapCtx: gsap.Context | null = null;

    const runTimeline = async () => {
      // 1. Make sure DM Sans 700 is actually loaded before we measure anything.
      //    Measuring with a fallback font was the cause of the wrong mobile scaling:
      //    the canvas width of "HRITHIK M" differs between DM Sans and the fallback.
      //    Ceiling is 1500ms so a very slow network can't block the intro forever.
      try {
        if (typeof document !== "undefined" && document.fonts) {
          await Promise.race([
            Promise.all([
              document.fonts.load('700 100px "DM Sans"', "HRITHIK M").catch(() => {}),
              document.fonts.ready,
            ]),
            new Promise((resolve) => setTimeout(resolve, 2000)),
          ]);
        }
      } catch {
        // Fallback: proceed even if font promise rejected
      }

      if (isCancelled || !containerRef.current) return;

      // 2. Register plugins and create hop ease
      gsap.registerPlugin(CustomEase, SplitText);
      CustomEase.create("hop", ".8, 0, .3, 1");

      // Split .card-title-2 outside gsap.context so gsapCtx.revert() at onComplete
      // does not unwrap its .word/.char spans and cause a kerning/spacing shift.
      cardTitle2SplitRef.current?.revert();
      const cardTitle2El = containerRef.current.querySelector<HTMLElement>(".card-title-2");
      if (cardTitle2El) {
        const split2 = new SplitText(cardTitle2El, {
          type: "words, chars",
          wordsClass: "word",
          charsClass: "char",
        });
        split2.chars.forEach((char, index) => {
          const originalText = char.textContent;
          char.innerHTML = `<span>${originalText}</span>`;
          if (index === 0) char.classList.add("first-char");
        });
        cardTitle2SplitRef.current = split2;
      }

      gsapCtx = gsap.context(() => {
        const root = containerRef.current;
        if (!root) return;

        const splitTextElements = (
          selector: string,
          type = "words,chars",
          addFirstChar = false
        ) => {
          const elements = root.querySelectorAll(selector);
          elements.forEach((element) => {
            const splitText = new SplitText(element, {
              type,
              wordsClass: "word",
              charsClass: "char",
            });

            if (type.includes("chars")) {
              splitText.chars.forEach((char, index) => {
                const originalText = char.textContent;
                char.innerHTML = `<span>${originalText}</span>`;

                if (addFirstChar && index === 0) {
                  char.classList.add("first-char");
                }
              });
            }
          });
        };

        // Recompute isMobile on load/mount
        const isMobile = window.innerWidth <= 1000;
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

        // 1. Single source of truth font sizes
        // M's final size from existing rem values (14rem desktop, 6rem mobile)
        const M_SIZE = (isMobile ? 6 : 14) * rem;
        const H_SIZE = M_SIZE / 2;

        // 2. Measure DM Sans 700 with canvas measureText
        const canvas = document.createElement("canvas");
        const mctx = canvas.getContext("2d");

        // Starting size of both "HRITHIK M" and the sliding "M" (they MUST match,
        // exactly like the desktop version where both are 6rem).
        let introFontSize = (isMobile ? 2.5 : 6) * rem;

        // Distance from viewport center to the centre of the "M" inside "HRITHIK M".
        // The sliding outro "M" starts exactly on top of that letter.
        let outroOffsetPx = 10 * rem; // desktop value (matches the CSS default of 10rem)

        // Width of the sliding "M" at its START size (mobile only, used for clearance maths)
        let mStartWidth = 0;

        // Read the exact computed webfont family from .intro-reveal
        const introFontFamily =
          (root ? getComputedStyle(root).fontFamily : null) || '"DM Sans", sans-serif';

        if (isMobile) {
          const targetWidth = window.innerWidth * 0.9;
          let fullWidthRatio = 5.1; // fallback: advance width of "HRITHIK M" per 1px font-size
          let mWidthRatio = 0.85; // fallback: advance width of "M" per 1px font-size

          if (mctx) {
            mctx.font = `700 100px ${introFontFamily}`;
            const full = mctx.measureText("HRITHIK M").width;
            const m = mctx.measureText("M").width;
            if (full > 0) fullWidthRatio = full / 100;
            if (m > 0) mWidthRatio = m / 100;
          }

          // Cover 90% of phone width, capped at desktop intro size (6rem) for tablets
          const idealFontSize = targetWidth / fullWidthRatio;
          introFontSize = Math.min(idealFontSize, 6 * rem);

          // Where the "M" of "HRITHIK M" sits relative to the viewport centre
          const titleWidth = fullWidthRatio * introFontSize;
          const mWidthAtIntro = mWidthRatio * introFontSize;
          outroOffsetPx = titleWidth / 2 - mWidthAtIntro / 2;
          mStartWidth = mWidthAtIntro;

          // IMPORTANT: size BOTH the intro title and the sliding M identically.
          // Previously only .intro-title h1 was resized, so the M stayed at 2.5rem.
          root
            .querySelectorAll<HTMLElement>(".intro-title h1, .outro-title h1")
            .forEach((el) => {
              el.style.fontSize = `${introFontSize}px`;
            });
        }

        // Drive the outro M start position from JS (CSS reads --outro-offset)
        root.style.setProperty("--outro-offset", `${outroOffsetPx}px`);

        // Split text matching index.js exactly (.card-title-2 is already split above)
        splitTextElements(".intro-title h1", "words, chars", true);
        splitTextElements(".outro-title h1");
        splitTextElements(".card-title-1", "words, chars", true);

        // Base untransformed font size of H in .intro-title h1
        const introTitleH1 = root.querySelector<HTMLElement>(".preloader .intro-title h1");
        const H_START_SIZE = introTitleH1
          ? parseFloat(window.getComputedStyle(introTitleH1).fontSize) || introFontSize
          : introFontSize;
        const H_SCALE = H_SIZE / H_START_SIZE;

        let mWidth = M_SIZE * 0.85;
        let mAscent = M_SIZE * 0.72;

        let hWidth = H_SIZE * 0.72;

        // In DM Sans Bold (700), stem thickness is ~11.5% of font size
        let mStemThickness = M_SIZE * 0.115;

        if (mctx) {
          mctx.font = `700 ${M_SIZE}px ${introFontFamily}`;
          const mMetrics = mctx.measureText("M");
          mWidth = mMetrics.width;
          mAscent = mMetrics.actualBoundingBoxAscent;

          mctx.font = `700 ${H_SIZE}px ${introFontFamily}`;
          const hMetrics = mctx.measureText("H");
          hWidth = hMetrics.width;

          // Measure DM Sans 700 'M' stem thickness directly via offscreen canvas
          try {
            const cSize = Math.ceil(M_SIZE);
            canvas.width = cSize;
            canvas.height = cSize;
            mctx.font = `700 ${M_SIZE}px ${introFontFamily}`;
            mctx.fillStyle = "black";
            mctx.textBaseline = "top";
            mctx.fillText("M", 0, 0);

            const imgData = mctx.getImageData(0, 0, cSize, cSize);
            const sampleY = Math.floor(mAscent * 0.5);
            let startX = -1;
            let endX = -1;
            for (let x = 0; x < cSize; x++) {
              const alpha = imgData.data[(sampleY * cSize + x) * 4 + 3];
              if (alpha > 128 && startX === -1) {
                startX = x;
              } else if (alpha <= 128 && startX !== -1) {
                endX = x;
                break;
              }
            }
            if (startX !== -1 && endX !== -1 && endX > startX) {
              mStemThickness = endX - startX;
            }
          } catch {
            // Fallback: DM Sans 700 stem thickness is ~11.5% of font size
          }
        }

        // Gap should always be 25% of the font weight or thickness of the letter M
        const gap = 0.25 * mStemThickness;
        const totalLockupWidth = hWidth + gap + mWidth;

        // Horizontally center the lockup in viewport
        const lockupLeft = (window.innerWidth - totalLockupWidth) / 2;
        const targetHLeft = lockupLeft;
        const targetMLeft = lockupLeft + hWidth + gap;

        // M's horizontal center is invariant under font-size scaling because .outro-title is centered on its position
        const targetMCenter = targetMLeft + mWidth / 2;
        const naturalMCenter = window.innerWidth / 2 + outroOffsetPx;
        const finalX_M = targetMCenter - naturalMCenter;

        // Measure H's natural untransformed position
        const hCharElem = root.querySelector<HTMLElement>(".preloader .intro-title .first-char");
        const hRect = hCharElem?.getBoundingClientRect();
        const hNaturalLeft = hRect && hRect.width > 0 ? hRect.left : window.innerWidth / 2 - 100;
        const finalX_H = targetHLeft - hNaturalLeft;

        // Vertical alignment: Top of H = Top of M, placed entirely in the top half (above 50% split)
        // M's line box at M_SIZE has height M_SIZE and is centered at viewport 50% (line box top at 50% - M_SIZE/2).
        // H has H_SCALE = H_SIZE / H_START_SIZE = (M_SIZE/2) / H_START_SIZE.
        // Translating H by (H_START_SIZE - M_SIZE) / 2 places H's line box top at (50% - M_SIZE/2)
        // and its line box bottom at exactly 50% (the midline).
        // A slight -2px offset guarantees that sub-pixel rounding / anti-aliasing never crosses 50%.
        const finalY_H = (H_START_SIZE - M_SIZE) / 2 - 2;

        // Keep existing pull-apart movement (+3rem on desktop, +1rem on mobile)
        const pullApartDelta = (isMobile ? 1.0 : 3.0) * rem;
        let pullApartX_H = finalX_H + pullApartDelta;

        // MOBILE / SMALL DEVICES ONLY: keep H and M from overlapping while they slide.
        // On a phone the final lockup is narrow, so the pulled-apart H (still at its large
        // start size) would land on top of the M (still near its start size). We clamp the
        // pull-apart position so H's right edge always stays left of M's left edge by a
        // clearance. Because H and M tween with the same ease and duration, a positive gap
        // at the start and at the end of each tween guarantees a positive gap throughout.
        // Desktop keeps the original behaviour untouched.
        if (isMobile && mStartWidth > 0) {
          const hStartWidth = hRect && hRect.width > 0 ? hRect.width : H_START_SIZE * 0.72;
          const clearance = 0.75 * rem;
          // M's left edge once it has slid to its target centre, still at its start size
          const mLeftAtPull = targetMCenter - mStartWidth / 2;
          // H's right edge must stay left of that
          const maxPullX = mLeftAtPull - clearance - hStartWidth - hNaturalLeft;
          pullApartX_H = Math.min(pullApartX_H, maxPullX);
        }

        // Initial positions for split-overlay (bottom half of M)
        gsap.set(".split-overlay .outro-title .char span", { y: "0%" });

        gsap.set(".split-overlay .outro-title .char", {
          x: finalX_M,
          fontSize: `${M_SIZE}px`,
          force3D: true,
        });

        gsap.set(".container", {
          clipPath: "polygon(0% 49.8%, 0% 49.8%, 0% 50.2%, 0% 50.2%)",
        });

        // SplitText and initial transform states are prepared; reveal typography
        root.classList.add("is-ready");

        const tl = gsap.timeline({
          defaults: { ease: "hop" },
          onComplete: () => {
            if (typeof window !== "undefined") {
              window.scrollTo(0, 0);
              document.documentElement.scrollTop = 0;
              document.body.scrollTop = 0;
            }
            // Apply is-done before setIsFinished triggers gsapCtx.revert() so
            // .intro-reveal.is-done .card-title-2 .char span holds y: 0% with zero flicker.
            root.classList.add("is-done");
            // Unmount preloader, unlock scroll, notify app
            setIsFinished(true);
            setIntroDone(true);
          },
        });

        tl.to(
          ".preloader .intro-title .char span",
          {
            y: "0%",
            duration: 0.75,
            stagger: 0.05,
          },
          0.5
        )
          .to(
            ".preloader .intro-title .char:not(.first-char) span",
            {
              y: "100%",
              duration: 0.75,
              stagger: 0.05,
            },
            2
          )
          .to(
            ".preloader .outro-title .char span",
            {
              y: "0%",
              duration: 0.75,
              stagger: 0.075,
            },
            2.5
          )
          .to(
            ".preloader .intro-title .first-char",
            {
              x: pullApartX_H,
              duration: 1,
              force3D: true,
            },
            3.5
          )
          .to(
            ".preloader .outro-title .char",
            {
              x: finalX_M,
              duration: 1,
              force3D: true,
            },
            3.5
          )
          .to(
            ".preloader .intro-title .first-char",
            {
              x: finalX_H,
              y: finalY_H,
              scale: H_SCALE,
              duration: 0.75,
              force3D: true,
            },
            4.5
          )
          .to(
            ".preloader .outro-title .char",
            {
              x: finalX_M,
              fontSize: `${M_SIZE}px`,
              duration: 0.75,
              autoRound: false,
              force3D: true,
              onComplete: () => {
                gsap.set(".preloader", {
                  clipPath: "polygon(0% 0%, 100% 0%, 100% 50%, 0% 50%)",
                });
                gsap.set(".split-overlay", {
                  clipPath: "polygon(0% 50%, 100% 50%, 100% 100%, 0% 100%)",
                });
              },
            },
            4.5
          )
          .to(
            ".container",
            {
              clipPath: "polygon(0% 49.8%, 100% 49.8%, 100% 50.2%, 0% 50.2%)",
              duration: 1,
            },
            5
          );

        tl.to(
          [".preloader", ".split-overlay"],
          {
            y: (i: number) => (i === 0 ? "-50%" : "50%"),
            duration: 1,
          },
          6
        )
          .to(
            ".container",
            {
              clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
              duration: 1,
            },
            6
          )
          .to(
            // [".container .card", ".container .hero-shapes-wrapper"],
            [".container .card"],
            {
              clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
              duration: 0.75,
              onStart: () => {
                neonRef.current?.replay();
              },
              onComplete: () => {
                halftoneRef.current?.startIntro(true);
              },
            },
            6.25
          )
          // Phase 1: "Hey there!" entrance animation (starts after dots bloom begins on fully displayed card)
          .to(
            ".container .card-title-1 .char span",
            {
              y: "0%",
              duration: 0.65,
              stagger: 0.04,
            },
            7.3
          )
          // Phase 2: "Hey there!" reverse animation (after clear reading pause)
          .to(
            ".container .card-title-1 .char span",
            {
              y: "100%",
              duration: 0.5,
              stagger: 0.03,
            },
            8.9
          )
          // Phase 3: "I'm Hrithik" entrance animation
          .to(
            ".container .card-title-2 .char span",
            {
              y: "0%",
              duration: 0.7,
              stagger: 0.04,
            },
            9.5
          )
          // Hold settle buffer so final text is fully settled before timeline completes
          .set({}, {}, 11.0);
      }, containerRef);
    };

    const container = containerRef.current;
    runTimeline();

    return () => {
      isCancelled = true;
      if (container) {
        container.classList.remove("is-ready");
        container.style.removeProperty("--outro-offset");
      }
      if (gsapCtx) {
        gsapCtx.revert();
      }
    };
  }, [introDone, shouldRunIntro, setIntroDone, isFinished]);

  // Revert persistent .card-title-2 SplitText only when the component unmounts
  useEffect(() => {
    return () => {
      cardTitle2SplitRef.current?.revert();
      cardTitle2SplitRef.current = null;
    };
  }, []);

  // Scroll-driven rings, liquid contact and the card's subtle impact wobble (see useHeroScroll.ts)
  useHeroScroll(containerRef, cardRef);

  const handleScrollDown = () => {
    const homeEl = document.getElementById("home");
    if (homeEl) {
      homeEl.scrollIntoView({ behavior: "smooth" });
    } else {
      window.scrollTo({ top: window.innerHeight, behavior: "smooth" });
    }
  };

  return (
    <div
      ref={containerRef}
      className={`intro-reveal ${isFinished ? "is-done" : "is-animating"}`}
      data-theme={currentTheme}
      aria-label="Introduction Reveal"
    >
      {/* Strict preloader overlays: completely unmounted when timeline completes */}
      {!isFinished && (
        <>
          <div className="preloader">
            <div className="intro-title">
              <h1>HRITHIK M</h1>
            </div>
            <div className="outro-title">
              <h1>M</h1>
            </div>
          </div>

          <div className="split-overlay">
            <div className="intro-title">
              <h1>HRITHIK M</h1>
            </div>
            <div className="outro-title">
              <h1>M</h1>
            </div>
          </div>
        </>
      )}

      {/* Hero View: revealed by the preloader, then remains as the top hero section */}
      <div className="container w-full max-w-none m-0">
        <div className="hero-img">
          {/* <div className="hero-shapes-wrapper"><IntroHeroSvg /></div> */}
          <NeonReveal
            ref={neonRef}
            trigger={neonAutoPlay ? "mount" : "manual"}
            direction="right"
            revealDuration={2600}
            glow={0.8}
            mirrored
            hum={0.8}
            flicker={0.75}
            cornerBlur={1}
            dpr={1}
            backgroundColor={isLight ? "#ffffff" : "#000000"}
          />
        </div>

        <div className="card" ref={cardRef}>
          <div className="card-halftone">
            <HalftoneReveal
              ref={halftoneRef}
              src="/images/hero-halftone.png"
              mode="mono"
              shape="dot"
              cellSize={3}
              angle={45}
              inkColor="#ef4444"
              paperColor={paperColor}
              revealRadius={160}
              playIntro={isFinished}
              introDuration={2.2}
              style={{ width: "100%", height: "100%" }}
            />
          </div>
          <div className="card-titles">
            <h1 className="card-title card-title-1">Hey there!</h1>
            <h1 className="card-title card-title-2">I&apos;m Hrithik</h1>
          </div>
        </div>

        <footer>
          <button
            type="button"
            onClick={handleScrollDown}
            className="scroll-down-btn"
            aria-label="Scroll down to content"
            suppressHydrationWarning
          >
            <p>Scroll Down</p>
          </button>
        </footer>
      </div>
    </div>
  );
}

export default IntroReveal;
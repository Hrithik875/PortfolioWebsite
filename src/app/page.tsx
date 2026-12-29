"use client";

import React, { useRef, useEffect } from "react";
import { IntroReveal } from "@/components/IntroReveal";
import { Hero3DLoader } from "@/components/hero3d/Hero3DLoader";
import { About } from "@/components/about/About";
import GalleryLoader from "@/components/hero3d/GalleryLoader";

const USE_HERO_3D = process.env.NEXT_PUBLIC_HERO_3D === "true";
import { ScrollIndicator } from "@/components/about/ScrollIndicator";
import { SkillsSection } from "@/components/skills/SkillsSection";
import { ClosingSection } from "@/components/ClosingSection";

export default function HomePage() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.location.hash) {
      setTimeout(() => {
        const id = window.location.hash.substring(1);
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    } else {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  return (
    <div
      className="w-full relative min-h-screen flex flex-col items-stretch overflow-x-clip pt-0"
      ref={containerRef}
    >
      {/* Fixed scroll chrome: counter + progress rail */}
      <ScrollIndicator />

      {/* Hero Section: switch between 3D Hero and existing IntroReveal with NEXT_PUBLIC_HERO_3D=true */}
      {USE_HERO_3D ? (
        <>
          <IntroReveal introOnly />
          <Hero3DLoader />
        </>
      ) : (
        <div className="w-full">
          <IntroReveal />
        </div>
      )}

      {/* ── About section (full viewport width scroll-scrubbed replica) ─ */}
      <About />
      <GalleryLoader />

      {/* Skills — flows naturally below About, same background, no overlap panel */}
      <div className="w-full pb-20 lg:pb-0">
        <SkillsSection />
      </div>

      {/* Homepage ending: leads into the footer */}
      <ClosingSection />
    </div>
  );
}
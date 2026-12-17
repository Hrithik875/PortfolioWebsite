"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { useIntro } from "@/context/IntroContext";

const Hero3D = dynamic(() => import("./Hero3D"), {
  ssr: false,
  // holds the hero's space while loading, so the next section can't jump up
  loading: () => <div style={{ height: "350lvh" }} />,
});

export function Hero3DLoader() {
  const { introDone } = useIntro();
  // If Chrome ever kills the tab (out of memory) it reloads it at the OLD scroll position, i.e. straight back into
  // the heavy 3D sections, which can crash again in a loop. Always start a load from the top instead.
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    if (window.scrollY > 0) window.scrollTo(0, 0);
  }, []);
  return <Hero3D start={introDone} />;
}

export default Hero3DLoader;
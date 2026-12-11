"use client";

import dynamic from "next/dynamic";
import { useIntro } from "@/context/IntroContext";

const Hero3D = dynamic(() => import("./Hero3D"), {
  ssr: false,
  // holds the hero's space while loading, so the next section can't jump up
  loading: () => <div style={{ height: "350svh" }} />,
});

export function Hero3DLoader() {
  const { introDone } = useIntro();
  return <Hero3D start={introDone} />;
}

export default Hero3DLoader;
"use client";

import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { Canvas, type CanvasProps } from "@react-three/fiber";

const MAX_RETRIES = 3;

// Probe once per page load. Every probe context counts against the browser's limit until it is garbage collected.
let webglSupport: boolean | null = null;
function canUseWebGL() {
  if (webglSupport !== null) return webglSupport;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    webglSupport = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // free the test context
    c.width = c.height = 0;
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

/** budget phones: Chrome reports deviceMemory (GB, capped at 8) */
function isBudgetPhone() {
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  return window.matchMedia("(pointer: coarse)").matches && mem <= 4;
}

class Boundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

type Props = Omit<CanvasProps, "fallback"> & {
  poster: ReactNode;
  onContextRestored?: () => void;
};

export default function SafeCanvas({
  poster,
  children,
  onCreated,
  onContextRestored,
  frameloop = "always",
  gl: glProp,
  ...props
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [visible, setVisible] = useState(true);
  const [lost, setLost] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // lighter renderer settings on touch devices: no MSAA on budget phones, low-power GPU hint,
  // and no stencil / drawing-buffer copy (all of those cost GPU memory for nothing here)
  const [glDefaults] = useState(() => {
    const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
    return {
      antialias: !(typeof window !== "undefined" && isBudgetPhone()),
      powerPreference: coarse ? "low-power" : "high-performance",
      stencil: false,
      preserveDrawingBuffer: false,
    } as const;
  });

  useEffect(() => {
    queueMicrotask(() => setSupported(canUseWebGL()));
  }, []);

  // stop rendering off-screen scenes without destroying their context
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // if the context does not come back by itself, rebuild the canvas (a few times, with growing delay)
  useEffect(() => {
    if (!lost || attempt >= MAX_RETRIES) return;
    const t = setTimeout(() => {
      setLost(false);
      setAttempt((a) => a + 1);
    }, 2500 * (attempt + 1));
    return () => clearTimeout(t);
  }, [lost, attempt]);

  return (
    <div ref={ref} className="relative h-full w-full">
      {(supported === false || lost) && (
        <div className="absolute inset-0">{poster}</div>
      )}
      {supported && (
        <Boundary key={attempt} fallback={poster}>
          <div className="h-full w-full" style={{ opacity: lost ? 0 : 1 }}>
            <Canvas
              dpr={[1, 1.5]}
              {...props}
              gl={
                (typeof glProp === "function"
                  ? glProp
                  : { ...glDefaults, ...(glProp as object | undefined) }) as CanvasProps["gl"]
              }
              frameloop={visible ? frameloop : "never"}
              onCreated={(state) => {
                const el = state.gl.domElement;
                el.addEventListener("webglcontextlost", (e) => {
                  e.preventDefault(); // lets the browser restore it
                  setLost(true);
                });
                el.addEventListener("webglcontextrestored", () => {
                  setLost(false);
                  onContextRestored?.();
                });
                onCreated?.(state);
              }}
            >
              {children}
            </Canvas>
          </div>
        </Boundary>
      )}
    </div>
  );
}
"use client";

import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { Canvas, type CanvasProps } from "@react-three/fiber";

const MAX_RETRIES = 1;

function canUseWebGL() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext(); // free the test context
    return true;
  } catch {
    return false;
  }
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
  ...props
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [visible, setVisible] = useState(true);
  const [lost, setLost] = useState(false);
  const [attempt, setAttempt] = useState(0);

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

  // if the context does not come back, rebuild the canvas once
  useEffect(() => {
    if (!lost || attempt >= MAX_RETRIES) return;
    const t = setTimeout(() => {
      setLost(false);
      setAttempt((a) => a + 1);
    }, 3000);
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
              frameloop={visible ? frameloop : "never"}
              onCreated={(state) => {
                const el = state.gl.domElement;
                el.addEventListener("webglcontextlost", (e) => {
                  e.preventDefault();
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

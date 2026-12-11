"use client";

import { useEffect } from "react";
import { getFontFamily } from "@/lib/fonts-ready";

const SAFETY_TIMEOUT_MS = 5000;

export function FontGate() {
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    // Fonts are global; client-side route changes must never re-gate.
    if (window.__fontsReady || document.documentElement.dataset.fonts === "ready") {
      document.documentElement.dataset.fonts = "ready";
      window.__fontsReady = true;
      return;
    }

    let settled = false;
    const markReady = () => {
      if (settled) return;
      settled = true;
      document.documentElement.dataset.fonts = "ready";
      window.__fontsReady = true;
      window.dispatchEvent(new Event("fonts:ready"));
    };

    const timeoutId = window.setTimeout(markReady, SAFETY_TIMEOUT_MS);

    const loadAll = async () => {
      try {
        if (!document.fonts) {
          markReady();
          return;
        }

        const sansFamily = getFontFamily("--font-sans");

        const specs: Array<{ spec: string; sample: string }> = [
          { spec: `200 16px ${sansFamily}`, sample: "Hrithik 0123456789 Aa" },
          { spec: `300 16px ${sansFamily}`, sample: "Hrithik 0123456789 Aa" },
          { spec: `400 16px ${sansFamily}`, sample: "Hrithik 0123456789 Aa" },
          { spec: `500 16px ${sansFamily}`, sample: "Hrithik 0123456789 Aa" },
          { spec: `600 16px ${sansFamily}`, sample: "Hrithik 0123456789 Aa" },
          { spec: `700 32px ${sansFamily}`, sample: "HRITHIK M 0123456789 Aa" },
          { spec: `800 32px ${sansFamily}`, sample: "HRITHIK M. 0123456789 Aa" },
        ];

        await Promise.all(
          specs.map(({ spec, sample }) =>
            document.fonts.load(spec, sample).catch(() => [])
          )
        );
        await document.fonts.ready;

        if (process.env.NODE_ENV !== "production") {
          for (const { spec, sample } of specs) {
            if (!document.fonts.check(spec, sample)) {
              console.warn(`[FontGate] Font check returned false for: ${spec}`);
            }
          }
        }
      } catch {
        // Safety timeout / catch will still unblock rendering
      } finally {
        window.clearTimeout(timeoutId);
        markReady();
      }
    };

    void loadAll();

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, []);

  return null;
}

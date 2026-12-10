"use client";
import { useEffect, useRef, useState } from "react";

// The one new motion primitive the 7-act scroll needs: a reveal-on-scroll hook.
// IntersectionObserver per section adds an `in-view` class that the CSS transitions pick up
// (fade/translate/stagger). Zero dependency. Degrades cleanly: if the observer is missing or
// the user prefers reduced motion, the section starts in view so nothing is ever hidden.
// Once a section has been seen it stays seen (no re-hide as you scroll back up).
export function useInView<T extends HTMLElement = HTMLDivElement>(
  options: { rootMargin?: string; threshold?: number } = {},
): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const reduced =
    typeof window !== "undefined" &&
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [inView, setInView] = useState(reduced);

  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    if (typeof IntersectionObserver === "undefined") { setInView(true); return; }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) { setInView(true); io.disconnect(); break; }
        }
      },
      { rootMargin: options.rootMargin ?? "0px 0px -12% 0px", threshold: options.threshold ?? 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [inView, options.rootMargin, options.threshold]);

  return [ref, inView];
}

"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

/** Calls back on every frame, only while the element is on screen. */
export function useFrame<T extends Element>(callback: (dt: number) => void, paused = false) {
  const ref = useRef<T>(null);
  const saved = useRef(callback);
  useEffect(() => {
    saved.current = callback;
  });
  useEffect(() => {
    const el = ref.current;
    if (paused || !el) return;
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      saved.current(dt);
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver((entries) => {
      cancelAnimationFrame(raf);
      // a fast scroll delivers "out" and "in" together: the last one is current
      if (!entries[entries.length - 1].isIntersecting) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [paused]);
  return ref;
}

const QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

export const useReducedMotion = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );

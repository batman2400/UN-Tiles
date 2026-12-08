"use client";

import { useEffect, useRef, ReactNode } from "react";

type ScrollRevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  threshold?: number;
};

export function ScrollReveal({
  children,
  className = "",
  delay = 0,
  threshold = 0.05,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) {
      el.classList.remove("scroll-reveal-pending");
      el.classList.add("revealed");
      return;
    }

    // Only animate elements that start below the current viewport so SSR & above-fold stay immediately visible
    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.96) {
      el.classList.add("revealed");
      return;
    }

    el.classList.add("scroll-reveal-pending");
    const effectiveDelay = Math.min(Math.max(delay, 0), 180);
    let timerId: number | undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          timerId = window.setTimeout(() => {
            el.classList.remove("scroll-reveal-pending");
            el.classList.add("revealed");
          }, effectiveDelay);
          observer.unobserve(el);
        }
      },
      { threshold, rootMargin: "0px 0px 40px 0px" }
    );

    observer.observe(el);
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      observer.disconnect();
    };
  }, [delay, threshold]);

  return (
    <div ref={ref} className={`scroll-reveal ${className}`.trim()}>
      {children}
    </div>
  );
}

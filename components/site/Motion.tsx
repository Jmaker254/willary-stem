"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Site-wide motion layer. Everything is progressive: content is fully visible
 * without JS, and nothing animates for prefers-reduced-motion users.
 *  - scroll-reveal for cards and section headings below the fold (staggered)
 *  - progress bars fill when they scroll into view
 *  - a cursor "spotlight" on cards
 *  - a thin brand-gradient reading-progress bar
 */
const REVEAL = [
  ".section-head",
  ".section .eyebrow + h2",
  ".card",
  ".camp-card",
  ".tier",
  ".desk",
  ".supporter",
  ".account-tile",
  ".donate-aside",
  ".donate-form",
  ".need",
  ".post-card",
  ".product-card",
  ".support-faq details",
  ".timeline-item",
  ".camp-gallery img",
  "[data-reveal]",
].join(",");
const SPOT = ".card, .camp-card, .desk, .tier, .account-tile, .supporter";

export default function Motion() {
  const pathname = usePathname();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.documentElement;
    if (reduce) return;
    root.classList.add("motion");

    const vh = window.innerHeight;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("rv-in", "is-in");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );

    // Defer one frame so the new route's DOM is in place.
    const raf = requestAnimationFrame(() => {
      const main = document.querySelector("main");
      if (!main) return;
      const els = Array.from(main.querySelectorAll<HTMLElement>(REVEAL));
      const groupIndex = new Map<Element, number>();
      for (const el of els) {
        if (el.classList.contains("rv")) continue;
        const top = el.getBoundingClientRect().top;
        if (top < vh * 0.92) continue; // already on screen — never hide it
        const parent = el.parentElement!;
        const i = groupIndex.get(parent) ?? 0;
        groupIndex.set(parent, i + 1);
        el.style.setProperty("--rv-delay", `${Math.min(i, 6) * 70}ms`);
        el.classList.add("rv");
        io.observe(el);
      }
      main.querySelectorAll(".camp-bar, .mission-bar-watch").forEach((b) => {
        if (b.getBoundingClientRect().top < vh) b.classList.add("is-in");
        else io.observe(b);
      });
    });

    // Cursor spotlight
    const onMove = (ev: PointerEvent) => {
      const card = (ev.target as Element | null)?.closest?.(SPOT) as HTMLElement | null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${ev.clientX - r.left}px`);
      card.style.setProperty("--my", `${ev.clientY - r.top}px`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });

    // Reading progress
    const bar = document.getElementById("scroll-progress");
    const onScroll = () => {
      if (!bar) return;
      const max = root.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, [pathname]);

  return <div id="scroll-progress" aria-hidden />;
}

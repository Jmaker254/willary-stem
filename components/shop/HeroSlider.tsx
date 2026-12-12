"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";

export interface Slide {
  key: string;
  eyebrow?: string;
  title: string;
  text?: string;
  href: string;
  cta: string;
  image?: string | null;
  tone?: "sale" | "brand" | "dark";
}

/** Banner carousel: auto-advances (unless the visitor prefers less motion). */
export default function HeroSlider({ slides }: { slides: Slide[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = slides.length;

  useEffect(() => {
    if (n < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((v) => (v + 1) % n), 6000);
    return () => window.clearInterval(t);
  }, [n, paused]);

  if (n === 0) return null;
  return (
    <div
      className="shero"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-roledescription="carousel"
    >
      <div className="shero__track" style={{ transform: `translateX(-${i * 100}%)` }}>
        {slides.map((s, idx) => (
          <div
            key={s.key}
            className={`shero__slide shero__slide--${s.tone ?? "brand"}`}
            aria-roledescription="slide"
            aria-label={`${idx + 1} of ${n}`}
            aria-hidden={idx !== i}
          >
            {s.image && <Image src={s.image} alt="" fill sizes="100vw" className="shero__bg" priority={idx === 0} />}
            <div className="shero__copy">
              {s.eyebrow && <span className="shero__eyebrow">{s.eyebrow}</span>}
              <h2 className="shero__title">{s.title}</h2>
              {s.text && <p className="shero__text">{s.text}</p>}
              <Link className="btn btn--lg shero__cta" href={s.href} tabIndex={idx === i ? 0 : -1}>
                {s.cta}
              </Link>
            </div>
          </div>
        ))}
      </div>
      {n > 1 && (
        <>
          <button type="button" className="shero__arrow shero__arrow--prev" aria-label="Previous banner" onClick={() => setI((v) => (v - 1 + n) % n)}>
            ‹
          </button>
          <button type="button" className="shero__arrow shero__arrow--next" aria-label="Next banner" onClick={() => setI((v) => (v + 1) % n)}>
            ›
          </button>
          <div className="shero__dots">
            {slides.map((s, idx) => (
              <button
                key={s.key}
                type="button"
                aria-label={`Show banner ${idx + 1}`}
                aria-current={idx === i}
                className={`shero__dot${idx === i ? " is-on" : ""}`}
                onClick={() => setI(idx)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

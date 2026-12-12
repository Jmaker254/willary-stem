"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { isVideoUrl } from "@/lib/media";

export interface PlaceCard {
  slug: string;
  place: string;
  dateText?: string | null;
  childrenCount?: number | null;
  media: string[];
}

const STEP_MS = 1100;

/**
 * "Where we've been": one card per place. Hover (or keyboard focus) plays the
 * place's photos as a quick slideshow — or its video — and clicking opens the
 * full story. Still image only when the visitor prefers reduced motion.
 */
export default function PlaceCards({ places, next }: { places: PlaceCard[]; next?: { place: string; summary: string } | null }) {
  return (
    <ul className="places">
      {places.map((p, i) => (
        <Place key={p.slug} p={p} i={i} />
      ))}
      {next && (
        <li className="place place--next">
          <Link href="/partner" className="place__link">
            <div className="place__media place__media--next" aria-hidden>
              <span>＋</span>
            </div>
            <div className="place__body">
              <span className="place__when">Coming next</span>
              <h3>{next.place}</h3>
              <p className="place__cta">Sponsor the next visit →</p>
            </div>
          </Link>
        </li>
      )}
    </ul>
  );
}

function Place({ p, i }: { p: PlaceCard; i: number }) {
  const photos = p.media.filter((u) => !isVideoUrl(u));
  const video = p.media.find(isVideoUrl);
  const [on, setOn] = useState(false);
  // The other photos only load once someone shows interest in the card.
  const [armed, setArmed] = useState(false);
  const [idx, setIdx] = useState(0);
  const vid = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!on) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (video) {
      vid.current?.play().catch(() => {});
      return () => vid.current?.pause();
    }
    if (photos.length < 2) return;
    setIdx((n) => (n + 1) % photos.length);
    const t = setInterval(() => setIdx((n) => (n + 1) % photos.length), STEP_MS);
    return () => clearInterval(t);
  }, [on, video, photos.length]);

  const start = () => {
    setArmed(true);
    setOn(true);
  };
  const stop = () => {
    setOn(false);
    setIdx(0);
  };

  return (
    <li className={`place${on ? " is-on" : ""}`} style={{ ["--i" as string]: i }}>
      <Link
        href={`/impact/${p.slug}`}
        className="place__link"
        onMouseEnter={start}
        onMouseLeave={stop}
        onFocus={start}
        onBlur={stop}
      >
        <div className="place__media">
          {photos.length === 0 && !video && (
            <div className="place__blank" aria-hidden>
              🤖
            </div>
          )}
          {photos.slice(0, armed ? photos.length : 1).map((u, k) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={u}
              src={u}
              alt=""
              loading="lazy"
              className={k === idx && !(on && video) ? "is-shown" : undefined}
            />
          ))}
          {video && (
            <video
              ref={vid}
              src={on ? video : undefined}
              muted
              loop
              playsInline
              preload="none"
              className={on || photos.length === 0 ? "is-shown" : undefined}
              aria-hidden
            />
          )}
          {photos.length > 1 && (
            <div className="place__dots" aria-hidden>
              {photos.map((u, k) => (
                <span key={u} className={k === idx ? "is-on" : undefined} />
              ))}
            </div>
          )}
        </div>
        <div className="place__body">
          {p.dateText && <span className="place__when">{p.dateText}</span>}
          <h3>{p.place}</h3>
          <p className="place__cta">See the visit →</p>
        </div>
      </Link>
    </li>
  );
}

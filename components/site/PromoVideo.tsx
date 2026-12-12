"use client";

import { useEffect, useRef, useState } from "react";
import { embedUrl, isVideoUrl } from "@/lib/media";

/**
 * A promo clip that plays (muted, looping) while it's on screen and pauses
 * when scrolled away. YouTube/Vimeo links are embedded once they come into view.
 */
export default function PromoVideo({ src, title, poster }: { src: string; title: string; poster?: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [seen, setSeen] = useState(false);
  const embed = embedUrl(src);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setSeen(true);
        const v = vid.current;
        if (!v || reduce) return;
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (!embed && !isVideoUrl(src)) return null;

  return (
    <div ref={box} className="promo-video">
      {embed ? (
        seen ? (
          <iframe
            src={`${embed}${embed.includes("youtube") ? "?autoplay=1&mute=1&loop=1&playsinline=1&rel=0" : "?autoplay=1&muted=1&loop=1"}`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            loading="lazy"
          />
        ) : (
          <div className="promo-video__wait" aria-hidden />
        )
      ) : (
        <video
          ref={vid}
          src={src}
          poster={poster ?? undefined}
          muted
          loop
          playsInline
          controls
          preload="metadata"
          aria-label={title}
        />
      )}
    </div>
  );
}

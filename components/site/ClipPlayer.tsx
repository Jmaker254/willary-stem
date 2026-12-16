"use client";

import { useState } from "react";
import { embedUrl } from "@/lib/media";

/**
 * One short preview clip. Uploaded MP4s use the browser's own player (nothing
 * downloads until the visitor taps play — kind to mobile data). YouTube links
 * load the YouTube player only after a tap.
 * Starting one clip pauses any other clip on the page.
 */
export default function ClipPlayer({
  src,
  poster,
  title,
  shape = "tall",
}: {
  src: string;
  poster?: string | null;
  title: string;
  /** "tall" for phone-style 9:16 clips, "wide" for 16:9 (class intros). */
  shape?: "tall" | "wide";
}) {
  const embed = embedUrl(src);
  const [playing, setPlaying] = useState(false);
  const cls = `clip-player clip-player--${shape}`;

  if (embed) {
    const yt = embed.match(/youtube\.com\/embed\/([\w-]{11})/)?.[1];
    const thumb = poster || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null);
    return (
      <div className={cls}>
        {playing ? (
          <iframe
            src={`${embed}?autoplay=1&playsinline=1&rel=0`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <button type="button" className="clip-player__cover" onClick={() => setPlaying(true)} aria-label={`Play: ${title}`}>
            {thumb && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumb} alt="" loading="lazy" />
            )}
            <span className="clip-player__play" aria-hidden />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={cls}>
      <video
        // "#t=0.1" makes phones show the first frame as a cover when there's no poster.
        src={poster ? src : `${src}#t=0.1`}
        poster={poster ?? undefined}
        controls
        playsInline
        preload={poster ? "none" : "metadata"}
        aria-label={title}
        onPlay={(e) => {
          document.querySelectorAll<HTMLVideoElement>(".clip-player video").forEach((v) => {
            if (v !== e.currentTarget && !v.paused) v.pause();
          });
        }}
      />
    </div>
  );
}

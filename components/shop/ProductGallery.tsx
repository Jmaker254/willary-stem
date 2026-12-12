"use client";

import { useState } from "react";
import Image from "next/image";

/** Product photos: big image + thumbnails. */
export default function ProductGallery({ images, name, badge }: { images: string[]; name: string; badge?: string }) {
  const [i, setI] = useState(0);
  const current = images[i];
  return (
    <div className="pgal">
      <div className="pgal__main">
        {current ? (
          <a href={current} target="_blank" rel="noopener noreferrer" aria-label="Open the full-size photo">
            <Image src={current} alt={name} fill sizes="(max-width: 900px) 100vw, 560px" priority className="pgal__img" />
          </a>
        ) : (
          <span className="pcard__noimg" aria-hidden>
            📦
          </span>
        )}
        {badge && <span className="pbadge pbadge--sale pgal__badge">{badge}</span>}
      </div>
      {images.length > 1 && (
        <div className="pgal__thumbs">
          {images.map((src, idx) => (
            <button
              key={src}
              type="button"
              className={`pgal__thumb${idx === i ? " is-on" : ""}`}
              aria-label={`Photo ${idx + 1}`}
              aria-pressed={idx === i}
              onClick={() => setI(idx)}
            >
              <Image src={src} alt="" fill sizes="80px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

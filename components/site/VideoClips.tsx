import { getVideoClips } from "@/lib/content";
import { fullVideoLabel } from "@/lib/video-clips";
import type { ClipPage } from "@/lib/video-clips";
import ClipPlayer from "./ClipPlayer";

/**
 * A row of short preview clips for a page (chosen in Admin → Video clips).
 * Each links to the full video on TikTok / Instagram / YouTube.
 * Renders nothing until at least one clip is published for the page.
 */
export default async function VideoClips({
  page,
  eyebrow = "Watch",
  title = "See it in action",
  intro,
  className = "section",
}: {
  page: ClipPage;
  eyebrow?: string;
  title?: string;
  intro?: string;
  className?: string;
}) {
  const clips = await getVideoClips(page);
  if (clips.length === 0) return null;

  return (
    <section className={className} id="videos">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
          {intro && <p>{intro}</p>}
        </div>
        <div className={`clips${clips.length === 1 ? " clips--one" : ""}`}>
          {clips.map((c) => (
            <figure className="clip" key={c.id}>
              <ClipPlayer src={c.videoUrl} poster={c.posterUrl} title={c.title} />
              <figcaption>
                <strong>{c.title}</strong>
                {c.caption && <span>{c.caption}</span>}
                {c.fullUrl && (
                  <a className="clip__full" href={c.fullUrl} target="_blank" rel="noopener noreferrer">
                    {fullVideoLabel(c.fullUrl)} →
                  </a>
                )}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

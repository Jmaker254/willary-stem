/** The numeric id in a full TikTok video link (…/video/7312345678901234567). */
export function tiktokVideoId(url: string): string | null {
  return url.match(/tiktok\.com\/.*\/video\/(\d{8,})/)?.[1] ?? null;
}

/**
 * Plays one TikTok video in TikTok's own embedded player. Short share links
 * (vm.tiktok.com/…) carry no id, so those fall back to a plain link.
 */
export default function TiktokVideo({ url, title }: { url: string; title: string }) {
  const id = tiktokVideoId(url);
  if (!id)
    return (
      <a className="btn btn--primary" href={url} target="_blank" rel="noopener noreferrer">
        ▶ Watch on TikTok
      </a>
    );
  return (
    <div className="tiktok-video">
      <iframe
        src={`https://www.tiktok.com/player/v1/${id}?music_info=1&description=1&rel=0`}
        title={title}
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowFullScreen
        loading="lazy"
      />
    </div>
  );
}

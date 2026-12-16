/** Preview-clip helpers, safe to import from client or server. */

/** Where a clip can appear. The value is stored in VideoClip.pages. */
export const CLIP_PAGES = [
  { value: "home", label: "Home page" },
  { value: "wrc", label: "WRC 2027 page" },
  { value: "events", label: "Events page" },
  { value: "academy", label: "Academy (classes)" },
  { value: "nina", label: "Nina page" },
  { value: "iot", label: "Lab & IoT page" },
  { value: "impact", label: "Impact page" },
  { value: "about", label: "About page" },
] as const;

export type ClipPage = (typeof CLIP_PAGES)[number]["value"];

/** Which site a "full video" link points to, for the button text. */
export function platformOf(url: string | null | undefined): string | null {
  if (!url) return null;
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
  if (host.endsWith("tiktok.com")) return "TikTok";
  if (host.endsWith("instagram.com")) return "Instagram";
  if (host === "youtu.be" || host.endsWith("youtube.com")) return "YouTube";
  if (host.endsWith("facebook.com") || host === "fb.watch") return "Facebook";
  if (host === "x.com" || host.endsWith("twitter.com")) return "X";
  return "the full video";
}

/** "Watch the full video on TikTok" (or a neutral fallback). */
export function fullVideoLabel(url: string | null | undefined): string {
  const p = platformOf(url);
  if (!p || p === "the full video") return "Watch the full video";
  return `Watch the full video on ${p}`;
}

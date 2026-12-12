import Link from "next/link";
import type { SiteSettings } from "@/lib/types";

/**
 * Top-of-page announcement bar. Hidden when Settings → "Announcement text" is
 * empty; the link is optional (needs both a URL and a label).
 */
export default function Announce({ settings }: { settings: SiteSettings }) {
  const text = settings.announceText.trim();
  if (!text) return null;
  const link = settings.announceLink.trim();
  const label = settings.announceLinkLabel.trim();
  return (
    <div className="announce">
      <div className="container">
        <span>🚀 {text}</span>
        {link && label && <Link href={link}>{label}</Link>}
      </div>
    </div>
  );
}

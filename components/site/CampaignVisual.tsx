/** Campaign image, or a branded "photo coming soon" placeholder. */
export default function CampaignVisual({
  src,
  title,
  big = false,
}: {
  src: string | null;
  title: string;
  big?: boolean;
}) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={big ? title : ""} loading={big ? "eager" : "lazy"} />;
  }
  const icon = /3d|print/i.test(title) ? "🖨️" : /laptop|computer/i.test(title) ? "💻" : /robot|kit/i.test(title) ? "🤖" : "🎯";
  return (
    <span className={`camp-ph${big ? " camp-ph--big" : ""}`} role="img" aria-label={`${title} — photo coming soon`}>
      <span className="camp-ph__orb camp-ph__orb--a" aria-hidden />
      <span className="camp-ph__orb camp-ph__orb--b" aria-hidden />
      <span className="camp-ph__icon" aria-hidden>{icon}</span>
      <span className="camp-ph__label">Photo coming soon</span>
    </span>
  );
}

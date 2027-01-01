/**
 * "As seen on …" strip (Home and Nina). Outlet and link are edited in
 * Admin → Settings → Press & Nina for brands; an empty outlet hides it.
 */
export default function PressStrip({ name, url }: { name: string; url: string }) {
  if (!name.trim()) return null;
  const label = (
    <>
      <span className="press-strip__as">As seen on</span> <strong className="press-strip__name">{name}</strong>
      {url && <span className="press-strip__go">Read the story ↗</span>}
    </>
  );
  return (
    <aside className="press-strip" aria-label="Press">
      <div className="container">
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer">
            {label}
          </a>
        ) : (
          <span>{label}</span>
        )}
      </div>
    </aside>
  );
}

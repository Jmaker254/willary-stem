import type { Supporter } from "@/lib/donations";

export default function SupportersWall({ supporters }: { supporters: Supporter[] }) {
  if (supporters.length === 0) return null;
  return (
    <ul className="supporters">
      {supporters.map((s, i) => (
        <li key={i} className="supporter">
          <span className="supporter__avatar" aria-hidden>
            {s.name.startsWith("A friend") ? "💙" : s.name[0]?.toUpperCase()}
          </span>
          <div>
            <strong>{s.name}</strong>
            {s.campaign && <span className="supporter__for"> · {s.campaign}</span>}
            {s.message && <p>“{s.message}”</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

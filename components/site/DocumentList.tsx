import type { EventDocumentView } from "@/lib/content";
import { docLabel } from "@/lib/documents";

/** A list of downloadable documents; slots without a file say "Coming soon". */
export default function DocumentList({ docs }: { docs: EventDocumentView[] }) {
  return (
    <ul className="doc-list">
      {docs.map((d) => (
        <li key={d.id} className={d.fileUrl ? "" : "is-soon"}>
          <span className="doc-list__icon" aria-hidden>📄</span>
          <span className="doc-list__text">
            <strong>{d.title}</strong>
            {d.description && <span>{d.description}</span>}
          </span>
          {d.fileUrl ? (
            <a className="btn btn--ghost btn--sm doc-list__btn" href={d.fileUrl} target="_blank" rel="noopener noreferrer">
              Download <small>{docLabel(d.fileName, d.fileSize)}</small>
            </a>
          ) : (
            <span className="doc-list__soon">Coming soon</span>
          )}
        </li>
      ))}
    </ul>
  );
}

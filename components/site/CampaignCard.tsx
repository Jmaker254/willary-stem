import Link from "next/link";
import type { CampaignView } from "@/lib/donations";
import { pct } from "@/lib/donations";
import { formatKes } from "@/lib/money";

export function CampaignProgress({ c, big = false }: { c: CampaignView; big?: boolean }) {
  const p = pct(c.raisedKes, c.goalKes);
  return (
    <div className={`camp-progress${big ? " camp-progress--big" : ""}`}>
      <div
        className="camp-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={p}
        aria-label={`${p}% of the goal`}
      >
        <span style={{ width: `${Math.max(p, c.raisedKes > 0 ? 3 : 0)}%` }} />
      </div>
      <p className="camp-numbers">
        {c.status === "FUNDED" ? (
          <strong>Fully funded — thank you! 🎉</strong>
        ) : (
          <>
            <strong>{formatKes(c.raisedKes)}</strong> of {formatKes(c.goalKes)}
            {c.supporters > 0 && (
              <span className="camp-supporters">
                {" · "}
                {c.supporters} {c.supporters === 1 ? "supporter" : "supporters"}
              </span>
            )}
          </>
        )}
      </p>
    </div>
  );
}

export default function CampaignCard({ c }: { c: CampaignView }) {
  return (
    <article className="camp-card">
      <Link href={`/support/${c.slug}`} className="camp-card__img" tabIndex={-1} aria-hidden>
        {c.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.imageUrl} alt="" loading="lazy" />
        ) : (
          <span className="camp-card__ph">🎯</span>
        )}
        {c.featured && c.status === "ACTIVE" && <span className="camp-card__tag">Current goal</span>}
      </Link>
      <div className="camp-card__body">
        <h3>
          <Link href={`/support/${c.slug}`}>{c.title}</Link>
        </h3>
        <p>{c.summary}</p>
        <CampaignProgress c={c} />
        <div className="camp-card__cta">
          {c.status === "ACTIVE" && (
            <Link href={`/support/${c.slug}#give`} className="btn btn--primary btn--sm">
              Support this
            </Link>
          )}
          <Link href={`/support/${c.slug}`} className="card-link">
            Learn more →
          </Link>
        </div>
      </div>
    </article>
  );
}

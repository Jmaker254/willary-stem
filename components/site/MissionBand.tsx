"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export interface MissionVisit {
  place: string;
  childrenCount: number;
  photo?: string | null;
}

/**
 * "Mission 1,000" attention band: the children-reached number counts up and
 * the progress bar fills the first time the band scrolls into view. Latest
 * visits are called out underneath. Respects prefers-reduced-motion (renders
 * the final state immediately).
 */
export default function MissionBand({
  total,
  goal,
  latest,
  variant = "full",
}: {
  total: number;
  goal: number;
  latest: MissionVisit[];
  variant?: "full" | "compact";
}) {
  const ref = useRef<HTMLElement>(null);
  // null = not animating yet: show the real total (what the server renders,
  // so no-JS visitors and crawlers see the right number).
  const [shown, setShown] = useState<number | null>(null);
  const [started, setStarted] = useState(false);
  const pct = Math.min(100, (total / goal) * 100);

  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    // Arm the intro: CSS hides the number / empties the bar until "is-live".
    // Done on the DOM (not state) so server/no-JS output keeps real values.
    el.classList.add("is-armed");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setStarted(true);
        if (reduce) return;
        const dur = 1800;
        const t0 = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - t0) / dur);
          setShown(Math.round(total * (1 - Math.pow(1 - p, 3))));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [total]);

  const fmt = (n: number) => n.toLocaleString("en-US");

  return (
    <section
      ref={ref}
      className={`mission${started ? " is-live" : ""} mission--${variant}`}
      aria-label="Our mission"
    >
      <div className="container mission__inner">
        <span className="mission__badge">
          <span className="mission__dot" aria-hidden /> Our Mission
        </span>
        <h2 className="mission__statement">
          Put real robots in the hands of children who&apos;ve never had the
          chance, and spark the moment they realise{" "}
          <span className="mission__hl">they could build this too.</span>
        </h2>
        <p className="mission__why">
          We bring working robots, hands-on stations and mentors to
          children&apos;s homes and community centres, so curiosity and talent
          don&apos;t depend on which school a child attends. Our first milestone
          is {fmt(goal)} children.
        </p>

        {latest.length > 0 && (
          <div className="mission__latest">
            <span className="mission__new">Most recently</span>
            <ul>
              {latest.map((v) => (
                <li key={v.place}>
                  {v.photo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={v.photo} alt="" loading="lazy" />
                  )}
                  <span>with the children of {v.place}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mission__progress">
          <p className="mission__pct">
            <strong aria-hidden>{fmt(shown ?? total)}</strong>
            <span className="sr-only">{fmt(total)}</span> children so far, on
            the way to {fmt(goal)}
          </p>
          <div className="mission__track" aria-hidden>
            <div className="mission__fill" style={{ width: `${pct}%` }}>
              <span className="mission__shine" />
            </div>
          </div>
        </div>

        <div className="mission__cta">
          {variant === "compact" ? (
            <Link className="btn btn--light" href="/impact">
              See where we&apos;ve been →
            </Link>
          ) : null}
          <Link
            className={variant === "compact" ? "btn mission__ghost" : "btn btn--light"}
            href="/partner"
          >
            Sponsor a visit
          </Link>
        </div>
      </div>
    </section>
  );
}

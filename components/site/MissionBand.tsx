"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";

export interface MissionVisit {
  place: string;
  childrenCount: number;
  photo?: string | null;
}

/** One stop on the journey bar (oldest first). */
export interface JourneyStop {
  place: string;
  dateText?: string | null;
  childrenCount: number;
}

/** Seconds each segment takes to grow, and the stagger between them. */
const SEG_GROW = 0.7;
const SEG_STAGGER = 0.35;

/**
 * Mission band: leads with the mission statement; recent homes are named
 * underneath, then a journey bar toward the goal. Each visit is one segment
 * (hover/tap/focus shows where and when), segments grow in one after another
 * as the band scrolls into view, and a little robot rides the tip.
 * Respects prefers-reduced-motion (renders the final state immediately).
 */
export default function MissionBand({
  total,
  goal,
  latest,
  journey,
  variant = "full",
}: {
  total: number;
  goal: number;
  latest: MissionVisit[];
  journey: JourneyStop[];
  variant?: "full" | "compact";
}) {
  const ref = useRef<HTMLElement>(null);
  // null = not animating yet: show the real total (what the server renders,
  // so no-JS visitors and crawlers see the right number).
  const [shown, setShown] = useState<number | null>(null);
  const [started, setStarted] = useState(false);
  // Active journey stop + where its tooltip sits (px from the bar's left,
  // clamped so the card never runs off a phone screen).
  const [active, setActive] = useState<{ i: number; x: number } | null>(null);
  const journeyRef = useRef<HTMLDivElement>(null);
  const show = (i: number, seg: HTMLElement) => {
    const box = journeyRef.current?.getBoundingClientRect();
    const r = seg.getBoundingClientRect();
    if (!box) return;
    const half = Math.min(120, box.width / 2);
    const x = Math.min(Math.max(r.left + r.width / 2 - box.left, half), box.width - half);
    setActive({ i, x });
  };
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
  // Robot travels to the tip while the segments grow in, one after another.
  const travel = Math.max(1, (journey.length - 1) * SEG_STAGGER + SEG_GROW);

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
          <div
            ref={journeyRef}
            className="mission__journey"
            style={{ "--travel": `${travel}s` } as CSSProperties}
            onMouseLeave={() => setActive(null)}
          >
            <div className="mission__track">
              {journey.map((stop, i) => (
                <button
                  type="button"
                  key={`${i}-${stop.place}`}
                  className={`mission__seg${active?.i === i ? " is-active" : ""}`}
                  style={
                    {
                      width: `${(stop.childrenCount / goal) * 100}%`,
                      "--delay": `${i * SEG_STAGGER}s`,
                    } as CSSProperties
                  }
                  aria-label={`${stop.place}${stop.dateText ? `, ${stop.dateText}` : ""}`}
                  aria-describedby={active?.i === i ? "mission-tip" : undefined}
                  onMouseEnter={(e) => show(i, e.currentTarget)}
                  onFocus={(e) => show(i, e.currentTarget)}
                  onBlur={() => setActive(null)}
                  onClick={(e) => show(i, e.currentTarget)}
                />
              ))}
              <span className="mission__bot" style={{ left: `${pct}%` }} aria-hidden>
                <span>🤖</span>
              </span>
              <span className="mission__goal" aria-hidden>
                🏁
              </span>
            </div>
            {active && journey[active.i] && (
              <span
                id="mission-tip"
                className="mission__tip"
                role="tooltip"
                style={{ left: active.x }}
                key={active.i}
              >
                <strong>{journey[active.i].place}</strong>
                {journey[active.i].dateText && (
                  <small>{journey[active.i].dateText}</small>
                )}
              </span>
            )}
            <p className="mission__hint" aria-hidden>
              Each step is a visit. Hover or tap to see where we&apos;ve been.
            </p>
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
            href="/support"
          >
            Support the mission
          </Link>
        </div>
      </div>
    </section>
  );
}

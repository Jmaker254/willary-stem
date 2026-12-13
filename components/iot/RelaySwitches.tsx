"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { SwitchView } from "@/lib/iot-portal";

type SetFn = (index: number, on: boolean) => Promise<{ ok: boolean; message?: string }>;

/**
 * On/off switches for a device's relays. Tapping saves the wanted state; the
 * board picks it up within a few seconds and reports back, then the switch
 * stops saying "Switching…". While this is on screen the board checks in fast.
 */
export default function RelaySwitches({
  switches,
  online,
  setRelay,
  watch,
}: {
  switches: SwitchView[];
  online: boolean;
  setRelay: SetFn;
  watch: () => Promise<void>;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Taps not yet reflected by the server: {on, base} where base = the server's
  // wanted value when tapped. Once the server value moves on, the tap is done.
  const [local, setLocal] = useState<Record<number, { on: boolean; base: boolean }>>({});
  const wantOf = (s: SwitchView) => {
    const l = local[s.index];
    return l && l.base === s.wanted ? l.on : s.wanted;
  };
  const [error, setError] = useState<string | null>(null);
  const follow = useRef<ReturnType<typeof setInterval> | null>(null);

  // Keep the board in fast mode while the page is open and visible.
  // (Ref so a refresh — which hands us a new bound action — doesn't re-ping.)
  const watchRef = useRef(watch);
  useEffect(() => {
    watchRef.current = watch;
  }, [watch]);
  useEffect(() => {
    const ping = () => {
      if (document.visibilityState === "visible") void watchRef.current();
    };
    ping();
    const id = setInterval(ping, 60_000);
    document.addEventListener("visibilitychange", ping);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", ping);
    };
  }, []);

  const pending = switches.some((s) => s.actual !== null && s.actual !== wantOf(s));
  useEffect(() => {
    if (!pending) {
      if (follow.current) clearInterval(follow.current);
      follow.current = null;
      return;
    }
    if (follow.current) return;
    let n = 0;
    follow.current = setInterval(() => {
      n += 1;
      router.refresh();
      if (n >= 15 && follow.current) {
        clearInterval(follow.current);
        follow.current = null;
      }
    }, 2000);
  }, [pending, router]);
  useEffect(() => () => { if (follow.current) clearInterval(follow.current); }, []);

  function flip(s: SwitchView) {
    const on = !wantOf(s);
    setLocal((c) => ({ ...c, [s.index]: { on, base: s.wanted } }));
    setError(null);
    startTransition(async () => {
      const r = await setRelay(s.index, on);
      if (!r.ok) {
        setError(r.message ?? "Couldn't switch — try again.");
        setLocal((c) => {
          const next = { ...c };
          delete next[s.index];
          return next;
        });
      }
      router.refresh();
    });
  }

  return (
    <section className="iot-switches" aria-label="Switches">
      <div className="iot-switches__head">
        <h2>Switches</h2>
        {!online && <span className="iot-switches__off">Device offline — switches apply when it reconnects</span>}
      </div>
      <ul>
        {switches.map((s) => {
          const want = wantOf(s);
          const moving = s.actual !== null && s.actual !== want;
          return (
            <li key={s.index} className={`iot-switch${want ? " is-on" : ""}`}>
              <button
                type="button"
                role="switch"
                aria-checked={want}
                onClick={() => flip(s)}
                className="iot-switch__btn"
              >
                <span className="iot-switch__track" aria-hidden>
                  <span className="iot-switch__knob" />
                </span>
                <span className="iot-switch__name">{s.name}</span>
                <span className="iot-switch__state">
                  {moving ? "Switching…" : s.actual === null ? (want ? "On (waiting for device)" : "Off") : want ? "On" : "Off"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p className="field-error" role="alert">{error}</p>}
    </section>
  );
}

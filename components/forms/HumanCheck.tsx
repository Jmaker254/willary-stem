"use client";

import { useEffect, useRef } from "react";

/**
 * Cloudflare Turnstile widget. Renders nothing until
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY is set. Put it inside a <form>: it adds a
 * hidden "cf-turnstile-response" field the server checks (lib/turnstile.ts).
 *
 * Tokens are single-use, so pass the form's action state as `resetOn`: after
 * every submit the widget fetches a fresh token for the next attempt.
 */
// Real site keys look like "0x4AAAA…". Anything else (a typo, a variable name pasted
// as the value) would make Cloudflare reject every visitor, so we treat it as unset.
const RAW_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";
// Site keys are ~24 characters; secret keys are 35 — a secret pasted here is rejected (and must never be public).
const SITE_KEY = /^0x[A-Za-z0-9_-]{10,30}$/.test(RAW_KEY) ? RAW_KEY : undefined;
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loader: Promise<TurnstileApi> | null = null;
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SRC;
      s.async = true;
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
      s.onerror = () => {
        loader = null;
        reject(new Error("turnstile failed to load"));
      };
      document.head.appendChild(s);
    });
  }
  return loader;
}

export default function HumanCheck({ resetOn }: { resetOn?: unknown }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  useEffect(() => {
    if (!SITE_KEY || !box.current) return;
    let cancelled = false;
    loadTurnstile()
      .then((t) => {
        if (cancelled || !box.current || widget.current) return;
        widget.current = t.render(box.current, {
          sitekey: SITE_KEY,
          appearance: "interaction-only",
          theme: "light",
          size: "flexible",
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, []);

  // Fresh token after each submit (the old one was spent on the server).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
  }, [resetOn]);

  if (!SITE_KEY) return null;
  return <div ref={box} className="human-check" />;
}

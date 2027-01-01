"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";

/** private = part of a sign-up form (names, numbers): never sent to the AI. */
type Msg = { role: "user" | "assistant"; content: string; buttons?: string[]; private?: boolean };
type Turn = { reply: string; buttons: string[]; state: Record<string, unknown>; matched: boolean };

export interface NinaLinks {
  whatsapp: string;
  tiktok: string;
  academy: string;
  wrc: string;
  support: string;
  impact: string;
  shop: string;
  lab: string;
  nina: string;
  contact: string;
}

const STORE = "nina-chat-v2";
const TURN_STORE = "nina-turn-v1";
const GREETING =
  "Hi! I'm Nina 👋 — Kenya's talking robot, built right here in Nairobi by Willary STEM. Ask me about classes, WRC 2027, our free robot visits or how to support. Want to meet me for real? Come watch me LIVE on TikTok!";

const CHIPS = ["Classes for my child", "Robotics competition", "Book Nina", "How can I support?", "Talk to a person"];

/** Turns bare URLs into links; everything else stays plain text (never HTML). */
function linkify(text: string): ReactNode {
  const parts = text.split(/(https?:\/\/[^\s)]+)/g);
  return parts.map((p, i) => {
    if (!/^https?:\/\//.test(p)) return <Fragment key={i}>{p}</Fragment>;
    const m = p.match(/^(.*?)([.,!?;:]*)$/)!;
    const url = m[1];
    let label = url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    if (label.length > 38) label = `${label.slice(0, 36)}…`;
    return (
      <Fragment key={i}>
        <a href={url} target={/willarystem\.com|localhost/.test(url) ? undefined : "_blank"} rel="noopener noreferrer">
          {label}
        </a>
        {m[2]}
      </Fragment>
    );
  });
}

function Face({ talking = false }: { talking?: boolean }) {
  return (
    <span className={`nina-face${talking ? " is-talking" : ""}`} aria-hidden>
      <span className="nina-face__eye" />
      <span className="nina-face__eye" />
      <span className="nina-face__mouth" />
    </span>
  );
}

export function OpenNina({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event("nina:open"))}>
      {children}
    </button>
  );
}

export default function NinaChat({ live, links }: { live: boolean; links: NinaLinks }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [hello, setHello] = useState(false);
  const [brain, setBrain] = useState(live);
  const turnState = useRef<Record<string, unknown>>({});
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) || "null");
      if (Array.isArray(saved)) setMsgs(saved.slice(-30));
      turnState.current = JSON.parse(sessionStorage.getItem(TURN_STORE) || "{}") || {};
    } catch {}
    if (!sessionStorage.getItem("nina-hello")) {
      const t = setTimeout(() => setHello(true), 5000);
      return () => clearTimeout(t);
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-30)));
    } catch {}
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [msgs]);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const show = () => {
    setOpen(true);
    setHello(false);
    sessionStorage.setItem("nina-hello", "1");
  };

  // Other buttons on the page can open the chat: window.dispatchEvent(new Event("nina:open")).
  useEffect(() => {
    const onOpen = () => show();
    window.addEventListener("nina:open", onOpen);
    return () => window.removeEventListener("nina:open", onOpen);
  }, []);

  /** Nina's built-in answers and sign-up forms (no AI). Null if the server can't be reached. */
  async function askTurn(q: string): Promise<Turn | null> {
    try {
      const res = await fetch("/api/nina/turn", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: q, state: turnState.current }),
      });
      if (!res.ok) return null;
      const turn = (await res.json()) as Turn;
      turnState.current = turn.state ?? {};
      try {
        sessionStorage.setItem(TURN_STORE, JSON.stringify(turnState.current));
      } catch {}
      return turn;
    } catch {
      return null;
    }
  }

  async function send(q: string) {
    q = q.trim().slice(0, 1500);
    if (!q || busy) return;
    setText("");
    const inForm = Boolean(turnState.current.form);
    const history: Msg[] = [...msgs, { role: "user", content: q, private: inForm }];
    setMsgs(history);
    setBusy(true);
    const reply = (content: string, extra: Partial<Msg> = {}) => setMsgs([...history, { role: "assistant", content, ...extra }]);
    const person = `Please WhatsApp the team and they'll help you right away: ${links.whatsapp}`;
    try {
      const turn = await askTurn(q);
      const formNow = Boolean(turn?.state?.form);
      if (turn && (turn.matched || inForm || formNow || !brain)) {
        reply(turn.reply, { buttons: turn.buttons, private: inForm || formNow });
        return;
      }
      // No matching fact: the AI answers (without anything typed into a form).
      const chat = history.filter((m) => !m.private).map(({ role, content }) => ({ role, content }));
      const res = await fetch("/api/nina", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: chat }),
      });
      if (res.status === 503) setBrain(false);
      if (!res.ok || !res.body) {
        if (res.status === 429) reply(`I've had so many chats I need a little rest 😅 Try again in a few minutes, or WhatsApp the team: ${links.whatsapp}`);
        else reply(turn?.reply ?? person, { buttons: turn?.buttons });
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        reply(acc);
      }
      if (!acc.trim()) reply(turn?.reply ?? person, { buttons: turn?.buttons });
    } catch {
      reply(`Oops, my circuits got a little tangled. ${person}`);
    } finally {
      setBusy(false);
    }
  }

  const waiting = busy && msgs[msgs.length - 1]?.role === "user";

  return (
    <>
      {open && (
        <div className="nina-panel" role="dialog" aria-label="Chat with Nina">
          <header className="nina-panel__head">
            <Face talking={busy} />
            <div className="nina-panel__who">
              <strong>Nina</strong>
              <span>Willary STEM&apos;s talking robot · made in Nairobi</span>
            </div>
            <a className="nina-live" href={links.tiktok} target="_blank" rel="noopener noreferrer">
              <span className="nina-live__dot" aria-hidden /> Watch me LIVE
            </a>
            <button type="button" className="nina-panel__x" onClick={() => setOpen(false)} aria-label="Close chat">
              ×
            </button>
          </header>

          <div className="nina-panel__msgs" ref={list} aria-live="polite">
            <div className="nina-msg nina-msg--bot">{linkify(GREETING)}</div>
            {msgs.map((m, i) => (
              <div key={i} className={`nina-msg nina-msg--${m.role === "user" ? "me" : "bot"}`}>
                {m.role === "user" ? m.content : linkify(m.content)}
              </div>
            ))}
            {waiting && (
              <div className="nina-msg nina-msg--bot nina-typing" aria-label="Nina is typing">
                <span /> <span /> <span />
              </div>
            )}
            {!busy && (() => {
              const last = msgs[msgs.length - 1];
              const chips = msgs.length === 0 ? CHIPS : last?.role === "assistant" ? last.buttons ?? [] : [];
              return chips.length > 0 ? (
                <div className="nina-chips">
                  {chips.map((c) => (
                    <button key={c} type="button" onClick={() => send(c)}>
                      {c}
                    </button>
                  ))}
                </div>
              ) : null;
            })()}
          </div>

          <form
            className="nina-panel__form"
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <textarea
              ref={input}
              rows={1}
              value={text}
              maxLength={1500}
              placeholder="Ask Nina anything…"
              aria-label="Message Nina"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(text);
                }
              }}
            />
            <button type="submit" disabled={busy || !text.trim()} aria-label="Send">
              ➤
            </button>
          </form>
          <p className="nina-panel__note">
            Nina can make mistakes — for bookings and payments, the team confirms everything.
          </p>
        </div>
      )}

      {!open && hello && (
        <button type="button" className="nina-hello" onClick={show}>
          Hi, I&apos;m Nina! 👋 Need help?
        </button>
      )}
      <button
        type="button"
        className={`nina-launch${open ? " is-open" : ""}`}
        onClick={() => (open ? setOpen(false) : show())}
        aria-label={open ? "Close chat with Nina" : "Chat with Nina"}
        aria-expanded={open}
      >
        {open ? <span className="nina-launch__x">×</span> : <Face />}
      </button>
    </>
  );
}

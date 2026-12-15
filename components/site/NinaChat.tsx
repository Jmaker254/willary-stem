"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";

type Msg = { role: "user" | "assistant"; content: string };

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

const STORE = "nina-chat-v1";
const GREETING =
  "Hi! I'm Nina 👋 — Kenya's talking robot, built right here in Nairobi by Willary STEM. Ask me about classes, WRC 2027, our free robot visits or how to support. Want to meet me for real? Come watch me LIVE on TikTok!";

const CHIPS = ["Classes for my child", "WRC 2027", "Meet Nina live", "How can I support?", "Talk to a person"];

/** Answers used when the AI brain isn't switched on (no API key) or is busy. */
function scripted(q: string, l: NinaLinks): string {
  const t = q.toLowerCase();
  if (/(live|tiktok|meet|see you|watch)/.test(t))
    return `I'd love to meet you! Come watch me LIVE on TikTok — I greet viewers by name, run quizzes and celebrate robotics: ${l.tiktok} — and meet me in person at WRC Edition II on Saturday 13 March 2027 in Nairobi. My story is here: ${l.nina}`;
  if (/(wrc|competition|compete|sumo|soccer|13 march|march)/.test(t))
    return `WRC Edition II — the Willary Robotics Competition Nairobi — is on Saturday 13 March 2027 (venue announced soon). 1,000 learners, robot battles, and me co-hosting on stage! Details and sponsorship: ${l.wrc}`;
  if (/(class|course|learn|child|kid|son|daughter|academy|book|lesson|teen|scratch|coding)/.test(t))
    return `Our Academy runs hands-on robotics and coding classes for kids, teens and adults. See classes, dates and prices and book here: ${l.academy} — or WhatsApp the team with questions: ${l.whatsapp}`;
  if (/(donat|support|give|help|sponsor|m-?pesa|paypal|fund)/.test(t))
    return `Thank you for wanting to help! You can give by M-Pesa, from abroad with a money-transfer app, or donate items: ${l.support} — companies and schools can partner with us too.`;
  if (/(visit|impact|home|orphan|community|children's home)/.test(t))
    return `Most weekends we take free, hands-on robotics to children's homes and communities — every child builds and drives their own robot car. See where we've been: ${l.impact}`;
  if (/(shop|kit|buy|arduino|component|sensor|board)/.test(t)) return `Robot kits, boards and components are in our shop: ${l.shop}`;
  if (/(iot|pcb|project|build me|custom|quote|lab)/.test(t)) return `Our Lab builds custom robots, PCBs and IoT systems. Tell us what you need: ${l.lab}`;
  if (/(how .*(built|made|work)|chip|esp|sensor|code|hardware|model|prompt)/.test(t))
    return `That's my little secret from the Nairobi workshop 🤫 Come see me in action LIVE on TikTok instead: ${l.tiktok}`;
  if (/(person|human|call|phone|whatsapp|contact|talk to|email)/.test(t))
    return `Of course! WhatsApp or call William and the team: ${l.whatsapp} — or use our contact page: ${l.contact}`;
  if (/^(hi|hello|hey|habari|mambo|niaje|jambo|sasa)\b/.test(t))
    return "Hello there! 😊 What would you like to know — classes, WRC 2027, our robot visits, or how to support?";
  return `Great question! The team can answer that best — WhatsApp them here: ${l.whatsapp}. Or ask me about classes, WRC 2027, robot visits or supporting the mission.`;
}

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
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) || "null");
      if (Array.isArray(saved)) setMsgs(saved.slice(-30));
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

  async function send(q: string) {
    q = q.trim().slice(0, 1500);
    if (!q || busy) return;
    setText("");
    const history: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs(history);
    setBusy(true);
    const reply = (content: string) => setMsgs([...history, { role: "assistant", content }]);
    try {
      if (!brain) {
        await new Promise((r) => setTimeout(r, 500));
        reply(scripted(q, links));
        return;
      }
      const res = await fetch("/api/nina", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      if (res.status === 503) setBrain(false);
      if (!res.ok || !res.body) {
        reply(
          res.status === 429
            ? `I've had so many chats I need a little rest 😅 — try again in a few minutes, or WhatsApp the team: ${links.whatsapp}`
            : scripted(q, links),
        );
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
      if (!acc.trim()) reply(scripted(q, links));
    } catch {
      reply(scripted(q, links));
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
            {msgs.length === 0 && (
              <div className="nina-chips">
                {CHIPS.map((c) => (
                  <button key={c} type="button" onClick={() => send(c)}>
                    {c}
                  </button>
                ))}
              </div>
            )}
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

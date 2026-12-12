"use client";

import HumanCheck from "./HumanCheck";
import { useActionState, useState } from "react";
import { submitDonation } from "@/actions/donations";
import { IDLE } from "@/lib/form";
import SubmitButton from "./SubmitButton";
import FormMessage from "./FormMessage";

type Method = "MPESA" | "PAYPAL" | "BANK" | "ITEMS";

export interface DonateFormProps {
  campaigns: { id: string; title: string }[];
  initialCampaignId?: string;
  mpesaNumber: string;
  mpesaName: string;
  paypalUrl: string;
  bankDetails: string;
  itemsWhatsapp: string;
  itemsEmail: string;
}

const KES_AMOUNTS = [500, 1000, 2500, 5000, 10000];
const USD_AMOUNTS = [10, 25, 50, 100];

/** paypal.me links accept an amount suffix: paypal.me/name/25USD */
function paypalHref(url: string, usd: number | null): string {
  if (!usd || !/paypal\.me\//i.test(url)) return url;
  return `${url.replace(/\/+$/, "")}/${usd}USD`;
}

export default function DonateForm(p: DonateFormProps) {
  const [state, action] = useActionState(submitDonation, IDLE);
  const methods: { key: Method; label: string; icon: string }[] = [
    ...(p.mpesaNumber ? [{ key: "MPESA" as const, label: "M-Pesa", icon: "📱" }] : []),
    ...(p.paypalUrl ? [{ key: "PAYPAL" as const, label: "PayPal / card", icon: "🌍" }] : []),
    ...(p.bankDetails ? [{ key: "BANK" as const, label: "Bank transfer", icon: "🏦" }] : []),
    { key: "ITEMS", label: "Give items", icon: "📦" },
  ];
  const [method, setMethod] = useState<Method>(methods[0].key);
  const [kes, setKes] = useState<number | null>(1000);
  const [usd, setUsd] = useState<number | null>(25);
  const [campaignId, setCampaignId] = useState(p.initialCampaignId ?? "");
  const [vals, setVals] = useState<Record<string, string>>({});
  const fe = state.status === "error" ? state.fieldErrors ?? {} : {};
  const campaignTitle = p.campaigns.find((c) => c.id === campaignId)?.title ?? "where it's needed most";

  if (state.status === "ok") {
    return (
      <div className="form-card donate-thanks" role="status">
        <div className="confetti" aria-hidden>
          {Array.from({ length: 28 }, (_, i) => (
            <span
              key={i}
              style={{
                ["--x" as string]: `${((i * 37) % 100) - 50}vw`,
                ["--r" as string]: `${(i * 97) % 720}deg`,
                ["--d" as string]: `${(i % 7) * 60}ms`,
                left: `${(i * 53) % 100}%`,
              }}
            />
          ))}
        </div>
        <div className="donate-thanks__icon" aria-hidden>💙</div>
        <h3>Thank you!</h3>
        <p>{state.message}</p>
      </div>
    );
  }

  const isKes = method === "MPESA" || method === "BANK";

  return (
    <form
      action={action}
      className="form-card donate-form"
      onSubmit={(e) => {
        const next: Record<string, string> = {};
        new FormData(e.currentTarget).forEach((v, k) => typeof v === "string" && (next[k] = v));
        setVals(next);
      }}
    >
      <div className="hp-field" aria-hidden>
        <label>
          Leave this empty
          <input type="text" name="hp_token" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <input type="hidden" name="method" value={method} />

      {/* 1 — what */}
      <div className="field">
        <label htmlFor="dn-campaign">I&apos;d like to support</label>
        <select id="dn-campaign" name="campaignId" value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
          <option value="">Where it&apos;s needed most</option>
          {p.campaigns.map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
      </div>

      {/* 2 — how */}
      <div className="field">
        <span className="field-label">How would you like to give?</span>
        <div className="donate-methods" role="tablist">
          {methods.map((m) => (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={method === m.key}
              className={`donate-method${method === m.key ? " is-on" : ""}`}
              onClick={() => setMethod(m.key)}
            >
              <span aria-hidden>{m.icon}</span> {m.label}
            </button>
          ))}
        </div>
      </div>

      {method === "ITEMS" ? (
        <div className="donate-panel">
          <p>
            Have a 3D printer, laptop, tools, components or kits you could give? Items are as
            valuable as money. Tell us what you have and we&apos;ll arrange collection in Nairobi.
          </p>
          <div className="donate-actions">
            <a
              className="btn btn--primary"
              href={`${p.itemsWhatsapp}${encodeURIComponent(` I'd like to donate items towards ${campaignTitle}.`)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp us
            </a>
            <a className="btn btn--ghost" href={`mailto:${p.itemsEmail}?subject=${encodeURIComponent("Donating items")}`}>
              Email {p.itemsEmail}
            </a>
          </div>
        </div>
      ) : (
        <>
          {/* amount */}
          <div className="field">
            <span className="field-label">Amount {isKes ? "(KES)" : "(USD)"}</span>
            <div className="donate-amounts">
              {(isKes ? KES_AMOUNTS : USD_AMOUNTS).map((a) => {
                const on = (isKes ? kes : usd) === a;
                return (
                  <button
                    key={a}
                    type="button"
                    className={`donate-amount${on ? " is-on" : ""}`}
                    aria-pressed={on}
                    onClick={() => (isKes ? setKes(a) : setUsd(a))}
                  >
                    {isKes ? a.toLocaleString("en-KE") : `$${a}`}
                  </button>
                );
              })}
              <input
                className="donate-amount donate-amount--other"
                type="number"
                min={1}
                inputMode="numeric"
                placeholder="Other"
                aria-label="Other amount"
                value={(isKes ? kes : usd) && !(isKes ? KES_AMOUNTS : USD_AMOUNTS).includes((isKes ? kes : usd)!) ? (isKes ? kes : usd)! : ""}
                onChange={(e) => {
                  const n = e.target.value ? Math.max(0, Math.round(Number(e.target.value))) : null;
                  if (isKes) setKes(n);
                  else setUsd(n);
                }}
              />
            </div>
            {method !== "MPESA" && (
              <>
                <input type="hidden" name="amount" value={(isKes ? kes : usd) ?? ""} />
                <input type="hidden" name="currency" value={isKes ? "KES" : "USD"} />
              </>
            )}
            {fe.amount && <p className="field-error">{fe.amount}</p>}
          </div>

          {method === "MPESA" && (
            <div className="donate-panel">
              <ol className="donate-steps">
                <li>
                  Open M-Pesa → <strong>Send Money</strong>
                </li>
                <li>
                  Send <strong>{kes ? `KES ${kes.toLocaleString("en-KE")}` : "any amount"}</strong> to{" "}
                  <strong className="donate-number">{p.mpesaNumber}</strong>
                  {p.mpesaName && <> ({p.mpesaName})</>}
                </li>
                <li>Paste the M-Pesa confirmation SMS below so we can match and thank you</li>
              </ol>
              <div className="field">
                <label htmlFor="dn-sms">M-Pesa confirmation message</label>
                <textarea
                  id="dn-sms"
                  name="mpesaMessage"
                  rows={3}
                  required
                  defaultValue={vals.mpesaMessage}
                  placeholder="e.g. TLC1ABC2DE Confirmed. Ksh1,000.00 sent to … on 12/12/26 at 3:15 PM …"
                />
                {fe.mpesaMessage && <p className="field-error">{fe.mpesaMessage}</p>}
              </div>
            </div>
          )}

          {method === "PAYPAL" && (
            <div className="donate-panel">
              <p>
                PayPal works from anywhere in the world — pay with your PayPal balance or a debit/credit card.
              </p>
              <a className="btn btn--primary" href={paypalHref(p.paypalUrl, usd)} target="_blank" rel="noopener noreferrer">
                Give {usd ? `$${usd}` : ""} with PayPal ↗
              </a>
              <p className="form-note" style={{ marginTop: 12 }}>
                After paying, fill in your details below so we can match your gift and thank you.
              </p>
              <div className="field">
                <label htmlFor="dn-ref">PayPal transaction ID (optional)</label>
                <input id="dn-ref" name="reference" defaultValue={vals.reference} />
              </div>
            </div>
          )}

          {method === "BANK" && (
            <div className="donate-panel">
              <pre className="donate-bank">{p.bankDetails}</pre>
              <p className="form-note">
                After the transfer, fill in your details below so we can match your gift and thank you.
              </p>
              <div className="field">
                <label htmlFor="dn-ref">Transfer reference (optional)</label>
                <input id="dn-ref" name="reference" defaultValue={vals.reference} />
              </div>
            </div>
          )}

          {/* who */}
          <div className="donate-who">
            <div className="field">
              <label htmlFor="dn-name">Your name</label>
              <input id="dn-name" name="name" required autoComplete="name" defaultValue={vals.name} />
              {fe.name && <p className="field-error">{fe.name}</p>}
            </div>
            <div className="field">
              <label htmlFor="dn-email">Email (for your thank-you &amp; receipt)</label>
              <input id="dn-email" name="email" type="email" required autoComplete="email" defaultValue={vals.email} />
              {fe.email && <p className="field-error">{fe.email}</p>}
            </div>
          </div>
          <div className="field">
            <label htmlFor="dn-msg">A message for the children (optional)</label>
            <input id="dn-msg" name="message" maxLength={500} defaultValue={vals.message} />
          </div>
          <label className="donate-check">
            <input type="checkbox" name="anonymous" defaultChecked={vals.anonymous === "on"} /> Don&apos;t show my name on
            the supporters wall
          </label>

          <HumanCheck resetOn={state} />
          <SubmitButton className="btn btn--primary btn--block" pendingText="Sending…">
            {method === "MPESA" ? "I've sent it — confirm my gift" : "I've paid — let Willary STEM know"}
          </SubmitButton>
          <FormMessage state={state} />
        </>
      )}
    </form>
  );
}

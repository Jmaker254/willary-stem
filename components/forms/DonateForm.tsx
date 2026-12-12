"use client";

import HumanCheck from "./HumanCheck";
import { useActionState, useState } from "react";
import { submitDonation } from "@/actions/donations";
import { IDLE } from "@/lib/form";
import SubmitButton from "./SubmitButton";
import FormMessage from "./FormMessage";

type Method = "MPESA" | "TRANSFER" | "CROWDFUND" | "PAYPAL" | "BANK" | "ITEMS";

export interface DonateNeed {
  item: string;
  priceKes: number | null;
}

export interface DonateFormProps {
  campaigns: { id: string; title: string; needs?: DonateNeed[] }[];
  initialCampaignId?: string;
  /** Pre-select one shopping-list line ("Cover this" buttons). */
  initialNeedItem?: string;
  mpesaNumber: string;
  /** Same number as +254 …, for money-transfer apps abroad. */
  mpesaIntl: string;
  mpesaName: string;
  paypalUrl: string;
  bankDetails: string;
  crowdfundUrl: string;
  crowdfundLabel: string;
  /** KES per USD; 0 hides dollar hints. */
  usdRate: number;
  itemsWhatsapp: string;
  itemsEmail: string;
}

const KES_AMOUNTS = [500, 1000, 2500, 5000, 10000];
const FX_AMOUNTS: Record<string, number[]> = {
  USD: [10, 25, 50, 100],
  ZAR: [200, 500, 1000, 2000],
  GBP: [10, 25, 50, 100],
  EUR: [10, 25, 50, 100],
};
const SYMBOL: Record<string, string> = { USD: "$", ZAR: "R", GBP: "£", EUR: "€", KES: "KES " };

/** paypal.me links accept an amount suffix: paypal.me/name/25USD */
function paypalHref(url: string, usd: number | null): string {
  if (!usd || !/paypal\.me\//i.test(url)) return url;
  return `${url.replace(/\/+$/, "")}/${usd}USD`;
}

const kesText = (n: number) => `KES ${n.toLocaleString("en-KE")}`;

export default function DonateForm(p: DonateFormProps) {
  const [state, action] = useActionState(submitDonation, IDLE);
  const methods: { key: Method; label: string; icon: string; soon?: boolean }[] = [
    ...(p.mpesaNumber ? [{ key: "MPESA" as const, label: "M-Pesa (Kenya)", icon: "📱" }] : []),
    ...(p.mpesaIntl ? [{ key: "TRANSFER" as const, label: "From abroad", icon: "🌍" }] : []),
    ...(p.crowdfundUrl ? [{ key: "CROWDFUND" as const, label: "Card / fundraiser", icon: "💳" }] : []),
    { key: "PAYPAL" as const, label: "PayPal", icon: "🅿️", soon: !p.paypalUrl },
    ...(p.bankDetails ? [{ key: "BANK" as const, label: "Bank transfer", icon: "🏦" }] : []),
    { key: "ITEMS", label: "Give items / help ship", icon: "📦" },
  ];
  const [method, setMethod] = useState<Method>(methods[0].key);
  const [campaignId, setCampaignId] = useState(p.initialCampaignId ?? "");
  const needsOf = (id: string) => (p.campaigns.find((c) => c.id === id)?.needs ?? []).filter((n) => n.priceKes);
  const startNeed = needsOf(p.initialCampaignId ?? "").find((n) => n.item === p.initialNeedItem);
  const [needItem, setNeedItem] = useState(startNeed?.item ?? "");
  const toUsd = (kes: number) => (p.usdRate ? Math.max(1, Math.round(kes / p.usdRate)) : null);
  const [kes, setKes] = useState<number | null>(startNeed?.priceKes ?? 1000);
  const [currency, setCurrency] = useState("USD");
  const [fx, setFx] = useState<number | null>(startNeed?.priceKes ? toUsd(startNeed.priceKes) : 25);
  const [vals, setVals] = useState<Record<string, string>>({});
  const fe = state.status === "error" ? state.fieldErrors ?? {} : {};
  const campaignTitle = p.campaigns.find((c) => c.id === campaignId)?.title ?? "where it's needed most";
  const needs = needsOf(campaignId);

  const pickNeed = (item: string) => {
    setNeedItem(item);
    const n = needs.find((x) => x.item === item);
    if (n?.priceKes) {
      setKes(n.priceKes);
      if (currency === "USD") setFx(toUsd(n.priceKes));
    }
  };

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
  const isFx = method === "TRANSFER" || method === "PAYPAL";
  const fxCurrency = method === "PAYPAL" ? "USD" : currency;
  const amounts = isKes ? KES_AMOUNTS : FX_AMOUNTS[fxCurrency];
  const value = isKes ? kes : fx;
  const setValue = (n: number | null) => (isKes ? setKes(n) : setFx(n));
  const usdHint = isKes && kes && p.usdRate ? `≈ $${toUsd(kes)!.toLocaleString("en-US")}` : "";
  const kesHint = isFx && fxCurrency === "USD" && fx && p.usdRate ? `≈ ${kesText(Math.round(fx * p.usdRate))}` : "";
  const recordable = method === "MPESA" || method === "TRANSFER" || method === "BANK" || (method === "PAYPAL" && !!p.paypalUrl);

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
      <input type="hidden" name="needItem" value={needItem} />

      {/* 1 — what */}
      <div className="field">
        <label htmlFor="dn-campaign">I&apos;d like to support</label>
        <select
          id="dn-campaign"
          name="campaignId"
          value={campaignId}
          onChange={(e) => {
            setCampaignId(e.target.value);
            setNeedItem("");
          }}
        >
          <option value="">Where it&apos;s needed most</option>
          {p.campaigns.map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
      </div>

      {needs.length > 0 && (
        <div className="field">
          <span className="field-label">Cover something specific? (optional)</span>
          <div className="donate-needs" role="radiogroup">
            <button
              type="button"
              role="radio"
              aria-checked={!needItem}
              className={`donate-need${!needItem ? " is-on" : ""}`}
              onClick={() => setNeedItem("")}
            >
              Anything towards the goal
            </button>
            {needs.map((n) => (
              <button
                key={n.item}
                type="button"
                role="radio"
                aria-checked={needItem === n.item}
                className={`donate-need${needItem === n.item ? " is-on" : ""}`}
                onClick={() => pickNeed(n.item)}
              >
                <span>{n.item}</span>
                <small>
                  {kesText(n.priceKes!)}
                  {p.usdRate ? ` · ≈ $${toUsd(n.priceKes!)!.toLocaleString("en-US")}` : ""}
                </small>
              </button>
            ))}
          </div>
        </div>
      )}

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
              className={`donate-method${method === m.key ? " is-on" : ""}${m.soon ? " is-soon" : ""}`}
              onClick={() => setMethod(m.key)}
            >
              <span aria-hidden>{m.icon}</span> {m.label}
              {m.soon && <em className="donate-soon">Coming soon</em>}
            </button>
          ))}
        </div>
      </div>

      {method === "ITEMS" && (
        <div className="donate-panel">
          <p>
            Have a 3D printer, laptop, tools, components or kits you could give? Items are as valuable as money — and
            so is help with <strong>shipping</strong>: if you can bring or courier something to Nairobi, or have a
            shipping account, tell us. We&apos;ll arrange collection.
          </p>
          <div className="donate-actions">
            <a
              className="btn btn--primary"
              href={`${p.itemsWhatsapp}${encodeURIComponent(` I'd like to help with items or shipping for ${campaignTitle}.`)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp us
            </a>
            <a className="btn btn--ghost" href={`mailto:${p.itemsEmail}?subject=${encodeURIComponent("Donating items / shipping")}`}>
              Email {p.itemsEmail}
            </a>
          </div>
        </div>
      )}

      {method === "CROWDFUND" && (
        <div className="donate-panel">
          <p>
            You can also give through our fundraiser on <strong>{p.crowdfundLabel}</strong> — every gift there goes to
            the same mission{campaignId ? <> and we&apos;ll put it towards <strong>{campaignTitle}</strong></> : null}.
          </p>
          <a className="btn btn--primary" href={p.crowdfundUrl} target="_blank" rel="noopener noreferrer">
            Give on {p.crowdfundLabel} ↗
          </a>
        </div>
      )}

      {method === "PAYPAL" && !p.paypalUrl && (
        <div className="donate-panel">
          <p>
            <strong>PayPal is coming soon.</strong> Until then, supporters outside Kenya can give with a money-transfer
            app straight to our M-Pesa
            {p.mpesaIntl ? " (see “From abroad”)" : ""}
            {p.crowdfundUrl ? <> or through our {p.crowdfundLabel} page</> : null}.
          </p>
          <div className="donate-actions">
            {p.mpesaIntl && (
              <button type="button" className="btn btn--primary" onClick={() => setMethod("TRANSFER")}>
                Give from abroad
              </button>
            )}
            {p.crowdfundUrl && (
              <a className="btn btn--ghost" href={p.crowdfundUrl} target="_blank" rel="noopener noreferrer">
                {p.crowdfundLabel} ↗
              </a>
            )}
          </div>
        </div>
      )}

      {recordable && (
        <>
          {/* amount */}
          <div className="field">
            <div className="donate-amount-head">
              <span className="field-label">
                Amount {isKes ? "(KES)" : `(${fxCurrency})`}
              </span>
              {method === "TRANSFER" && (
                <select
                  aria-label="Currency"
                  className="donate-currency"
                  value={currency}
                  onChange={(e) => {
                    setCurrency(e.target.value);
                    setFx(FX_AMOUNTS[e.target.value][1]);
                  }}
                >
                  <option value="USD">US dollars (USD)</option>
                  <option value="ZAR">SA rand (ZAR)</option>
                  <option value="GBP">British pounds (GBP)</option>
                  <option value="EUR">Euros (EUR)</option>
                </select>
              )}
            </div>
            <div className="donate-amounts">
              {amounts.map((a) => {
                const on = value === a;
                return (
                  <button
                    key={a}
                    type="button"
                    className={`donate-amount${on ? " is-on" : ""}`}
                    aria-pressed={on}
                    onClick={() => setValue(a)}
                  >
                    {isKes ? a.toLocaleString("en-KE") : `${SYMBOL[fxCurrency]}${a.toLocaleString("en-US")}`}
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
                value={value && !amounts.includes(value) ? value : ""}
                onChange={(e) => setValue(e.target.value ? Math.max(0, Math.round(Number(e.target.value))) : null)}
              />
            </div>
            {(usdHint || kesHint) && <p className="form-note">{usdHint || kesHint} (approximate)</p>}
            {method !== "MPESA" && (
              <>
                <input type="hidden" name="amount" value={value ?? ""} />
                <input type="hidden" name="currency" value={isKes ? "KES" : fxCurrency} />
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
                  Send <strong>{kes ? kesText(kes) : "any amount"}</strong> to{" "}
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

          {method === "TRANSFER" && (
            <div className="donate-panel">
              <p>
                <strong>Outside Kenya?</strong> Money-transfer apps can send straight to our M-Pesa — from South Africa,
                the UK, the US, Europe and many other countries.
              </p>
              <ol className="donate-steps">
                <li>
                  Open a money-transfer app that pays out to <strong>M-Pesa in Kenya</strong> — for example{" "}
                  <strong>WorldRemit</strong>, <strong>Remitly</strong> or <strong>Sendwave</strong>.
                </li>
                <li>
                  Choose <strong>Kenya</strong> → <strong>Mobile money / M-Pesa</strong>.
                </li>
                <li>
                  Recipient number: <strong className="donate-number">{p.mpesaIntl}</strong>
                  {p.mpesaName && (
                    <>
                      {" "}
                      — name <strong>{p.mpesaName}</strong> (it must match)
                    </>
                  )}
                </li>
                <li>Send the amount — the app shows its fee and exchange rate before you pay.</li>
                <li>Fill in the amount and the app&apos;s transfer reference below so we can match it and thank you.</li>
              </ol>
              <div className="field">
                <label htmlFor="dn-ref">Transfer reference and app (e.g. “Remitly 12345678”)</label>
                <input id="dn-ref" name="reference" required defaultValue={vals.reference} />
              </div>
            </div>
          )}

          {method === "PAYPAL" && p.paypalUrl && (
            <div className="donate-panel">
              <p>PayPal works from anywhere in the world — pay with your PayPal balance or a debit/credit card.</p>
              <a className="btn btn--primary" href={paypalHref(p.paypalUrl, fx)} target="_blank" rel="noopener noreferrer">
                Give {fx ? `$${fx}` : ""} with PayPal ↗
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
              <p className="form-note">After the transfer, fill in your details below so we can match your gift and thank you.</p>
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

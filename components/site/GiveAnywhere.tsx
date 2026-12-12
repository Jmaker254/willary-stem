import type { DonateConfig } from "@/lib/donations";

/** At-a-glance "how can I give from where I am?" strip shown above the donate form. */
export default function GiveAnywhere({ cfg }: { cfg: DonateConfig }) {
  const ways = [
    cfg.mpesaNumber && { icon: "📱", title: "In Kenya", text: "M-Pesa Send Money — paste the confirmation SMS and you're done." },
    cfg.mpesaIntl && {
      icon: "🌍",
      title: "Outside Kenya",
      text: "South Africa, UK, US, Europe… send dollars, rand, pounds or euros to our M-Pesa with WorldRemit, Remitly or Sendwave.",
    },
    cfg.crowdfundUrl && { icon: "💳", title: "By card", text: `Give through ${cfg.crowdfundLabel}.`, href: cfg.crowdfundUrl },
    { icon: "🅿️", title: "PayPal", text: cfg.paypalUrl ? "Works worldwide with PayPal or a card." : "Coming soon.", soon: !cfg.paypalUrl },
    { icon: "📦", title: "Items or shipping", text: "Donate the item itself, or help us ship or courier it to Nairobi." },
  ].filter(Boolean) as { icon: string; title: string; text: string; href?: string; soon?: boolean }[];

  return (
    <ul className="give-anywhere">
      {ways.map((w) => (
        <li key={w.title} className={w.soon ? "is-soon" : undefined}>
          <span className="give-anywhere__icon" aria-hidden>{w.icon}</span>
          <strong>{w.title}</strong>
          <p>
            {w.text}
            {w.href && (
              <>
                {" "}
                <a href={w.href} target="_blank" rel="noopener noreferrer">Open ↗</a>
              </>
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}

import type { EventTicketView } from "@/lib/content";
import { waHref } from "@/lib/whatsapp";

/** The WhatsApp message the Book button pre-fills. */
export function bookText(t: EventTicketView): string {
  if (t.waMessage) return t.waMessage;
  if (t.group === "companies")
    return `Hello William, we'd like the "${t.name}" package for WRC 2027 (13 March 2027).\nCompany name:\nContact person:\nPhone / email:`;
  return `Hello William, I'd like to book "${t.name}" for WRC 2027 (13 March 2027).\nMy name:\nHow many:\nPhone:`;
}

/** WRC tickets & packages as cards (prices come from Admin → Content → WRC tickets). */
export default function TicketCards({ items, phone }: { items: EventTicketView[]; phone: string }) {
  return (
    <div className="wrc-tickets__grid">
      {items.map((t) => (
        <article className="wrc-ticket" key={t.id}>
          <h4>{t.name}</h4>
          <p className="wrc-ticket__price">
            {t.price ? (
              <>
                {t.price}
                {t.unit && <small> {t.unit}</small>}
              </>
            ) : (
              <span className="wrc-ticket__soon">Price coming soon</span>
            )}
          </p>
          {t.covers && <p className="wrc-ticket__covers">{t.covers}</p>}
          <a
            className="btn btn--primary btn--block"
            href={waHref(phone, bookText(t))}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.price ? "Book on WhatsApp" : "Ask on WhatsApp"}
          </a>
        </article>
      ))}
    </div>
  );
}

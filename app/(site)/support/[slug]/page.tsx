import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DonateForm from "@/components/forms/DonateForm";
import { CampaignProgress } from "@/components/site/CampaignCard";
import SupportersWall from "@/components/site/SupportersWall";
import CampaignVisual from "@/components/site/CampaignVisual";
import { formatKes } from "@/lib/money";
import { getSettings } from "@/lib/content";
import { getCampaign, getCampaigns, getSupporters, donateConfig } from "@/lib/donations";
import { renderMarkdown } from "@/lib/markdown";
import { waHref } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await getCampaign(slug);
  if (!c) return { title: "Not found" };
  return {
    title: `${c.title} — Support Willary STEM`,
    description: c.summary,
    alternates: { canonical: `/support/${c.slug}` },
    openGraph: c.imageUrl ? { images: [{ url: c.imageUrl }] } : undefined,
  };
}

export default async function CampaignPage({ params }: Props) {
  const { slug } = await params;
  const c = await getCampaign(slug);
  if (!c) notFound();
  const [settings, open, supporters] = await Promise.all([
    getSettings(),
    getCampaigns(),
    getSupporters(12, c.id),
  ]);
  const cfg = donateConfig(settings);
  const active = open.filter((x) => x.status === "ACTIVE");
  const gallery = c.images.filter((u) => !/\.(mp4|webm|mov)$/i.test(u));

  return (
    <>
      <section className="section camp-hero">
        <div className="container camp-hero__grid">
          <div className="camp-hero__media">
            <CampaignVisual src={c.imageUrl} title={c.title} big />
          </div>
          <div>
            <p className="breadcrumb breadcrumb--dark">
              <Link href="/support">Support</Link> » {c.title}
            </p>
            <h1>{c.title}</h1>
            <p className="camp-hero__summary">{c.summary}</p>
            <CampaignProgress c={c} big />
            {c.status === "ACTIVE" ? (
              <a href="#give" className="btn btn--primary">Support this goal</a>
            ) : (
              <Link href="/support#give" className="btn btn--ghost">Give where it&apos;s needed most</Link>
            )}
          </div>
        </div>
      </section>

      {c.needs.length > 0 && (
        <section className="section">
          <div className="container" style={{ maxWidth: 820 }}>
            <span className="eyebrow">The shopping list</span>
            <h2>What we need</h2>
            <ul className="needs">
              {c.needs.map((n, i) => (
                <li key={i} className={`need${n.done ? " is-done" : ""}`} style={{ ["--i" as string]: i }}>
                  <span className="need__check" aria-hidden>{n.done ? "✓" : ""}</span>
                  <span className="need__item">
                    {n.item}
                    {n.done && <span className="need__got">Got it — thank you!</span>}
                  </span>
                  <span className="need__price">{n.priceKes ? formatKes(n.priceKes) : "—"}</span>
                </li>
              ))}
            </ul>
            {c.needs.some((n) => n.priceKes) && (
              <p className="needs__total">
                Total{" "}
                <strong>{formatKes(c.needs.reduce((s, n) => s + (n.priceKes ?? 0), 0))}</strong>
                {c.needs.some((n) => n.done) && (
                  <>
                    {" "}· still needed{" "}
                    <strong>{formatKes(c.needs.filter((n) => !n.done).reduce((s, n) => s + (n.priceKes ?? 0), 0))}</strong>
                  </>
                )}
              </p>
            )}
          </div>
        </section>
      )}

      {(c.body || gallery.length > 0) && (
        <section className="section section--alt">
          <div className="container" style={{ maxWidth: 820 }}>
            {c.body && <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(c.body) }} />}
            {gallery.length > 0 && (
              <div className="camp-gallery">
                {gallery.map((u) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={u} src={u} alt="" loading="lazy" />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {c.status === "ACTIVE" && (
        <section className="section" id="give">
          <div className="container" style={{ maxWidth: 680 }}>
            <span className="eyebrow">Give</span>
            <h2>Support “{c.title}”</h2>
            <DonateForm
              campaigns={active.map((x) => ({ id: x.id, title: x.title }))}
              initialCampaignId={c.id}
              mpesaNumber={cfg.mpesaNumber}
              mpesaName={cfg.mpesaName}
              paypalUrl={cfg.paypalUrl}
              bankDetails={cfg.bankDetails}
              itemsWhatsapp={waHref(settings.phone, "Hi Willary STEM!")}
              itemsEmail={settings.emailPartners}
            />
          </div>
        </section>
      )}

      {supporters.length > 0 && (
        <section className="section section--alt">
          <div className="container" style={{ maxWidth: 900 }}>
            <div className="section-head">
              <span className="eyebrow">Thank you</span>
              <h2>Supporters of this goal</h2>
            </div>
            <SupportersWall supporters={supporters} />
          </div>
        </section>
      )}
    </>
  );
}

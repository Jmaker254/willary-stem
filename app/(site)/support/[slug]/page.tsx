import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DonateForm from "@/components/forms/DonateForm";
import { CampaignProgress } from "@/components/site/CampaignCard";
import SupportersWall from "@/components/site/SupportersWall";
import CampaignVisual from "@/components/site/CampaignVisual";
import PromoVideo from "@/components/site/PromoVideo";
import GiveAnywhere from "@/components/site/GiveAnywhere";
import { formatKes } from "@/lib/money";
import { getSettings } from "@/lib/content";
import { getCampaign, getCampaigns, getSupporters, donateConfig } from "@/lib/donations";
import { renderMarkdown } from "@/lib/markdown";
import { waHref } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ item?: string }> };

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

export default async function CampaignPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { item } = await searchParams;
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
  const usd = (kes: number) => (cfg.usdRate ? `≈ $${Math.round(kes / cfg.usdRate).toLocaleString("en-US")}` : "");
  const open_ = c.status === "ACTIVE";
  const coverHref = (it: string) => `/support/${c.slug}?item=${encodeURIComponent(it)}#give`;
  const listTotal = c.needs.reduce((s, n) => s + (n.priceKes ?? 0), 0);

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
            {cfg.usdRate > 0 && (
              <p className="camp-usd">
                Goal {formatKes(c.goalKes)} <span>({usd(c.goalKes)})</span>
                {c.raisedKes > 0 && (
                  <>
                    {" "}· raised {formatKes(c.raisedKes)} <span>({usd(c.raisedKes)})</span>
                  </>
                )}
              </p>
            )}
            {c.status === "ACTIVE" ? (
              <a href="#give" className="btn btn--primary">Support this goal</a>
            ) : (
              <Link href="/support#give" className="btn btn--ghost">Give where it&apos;s needed most</Link>
            )}
          </div>
        </div>
      </section>

      {(c.productName || c.productUrl || c.videoUrl) && (
        <section className="section">
          <div className={`container machine${c.videoUrl ? "" : " machine--solo"}`}>
            {c.videoUrl && <PromoVideo src={c.videoUrl} title={c.productName ?? c.title} poster={c.imageUrl} />}
            <div className="machine__info">
              <span className="eyebrow">Exactly what we&apos;re buying</span>
              <h2>{c.productName ?? c.title}</h2>
              <p>
                This is the exact item your gift goes towards. Check its specs and current price on the seller&apos;s
                own shop — we&apos;ll post photos once it&apos;s in the lab with the children.
              </p>
              {c.productUrl && (
                <a className="btn btn--ghost" href={c.productUrl} target="_blank" rel="noopener noreferrer nofollow">
                  See it on the seller&apos;s shop ↗
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {c.needs.length > 0 && (
        <section className="section section--alt">
          <div className="container" style={{ maxWidth: 880 }}>
            <span className="eyebrow">Where every shilling goes</span>
            <h2>The full cost, line by line</h2>
            <p>Cover the whole goal, or pick one line — the machine, the materials or getting it here.</p>
            <ul className="needs">
              {c.needs.map((n, i) => (
                <li key={i} className={`need${n.done ? " is-done" : ""}`} style={{ ["--i" as string]: i }}>
                  <span className="need__check" aria-hidden>{n.done ? "✓" : ""}</span>
                  <span className="need__item">
                    {n.item}
                    {n.done && <span className="need__got">Got it — thank you!</span>}
                  </span>
                  <span className="need__price">
                    {n.priceKes ? formatKes(n.priceKes) : "—"}
                    {n.priceKes && cfg.usdRate > 0 && <small>{usd(n.priceKes)}</small>}
                  </span>
                  {open_ && !n.done && n.priceKes && (
                    <Link className="need__cover" href={coverHref(n.item)}>
                      Cover this
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            {listTotal > 0 && (
              <p className="needs__total">
                Total <strong>{formatKes(listTotal)}</strong>
                {cfg.usdRate > 0 && <> ({usd(listTotal)})</>}
                {c.needs.some((n) => n.done) && (
                  <>
                    {" "}· still needed{" "}
                    <strong>{formatKes(c.needs.filter((n) => !n.done).reduce((s, n) => s + (n.priceKes ?? 0), 0))}</strong>
                  </>
                )}
              </p>
            )}
            {cfg.usdRate > 0 && (
              <p className="form-note">Dollar amounts are approximate, at about KES {cfg.usdRate} to $1.</p>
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
            <GiveAnywhere cfg={cfg} />
            <DonateForm
              key={item ?? ""}
              campaigns={active.map((x) => ({ id: x.id, title: x.title, needs: x.needs.filter((n) => !n.done) }))}
              initialCampaignId={c.id}
              initialNeedItem={item}
              mpesaNumber={cfg.mpesaNumber}
              mpesaIntl={cfg.mpesaIntl}
              crowdfundUrl={cfg.crowdfundUrl}
              crowdfundLabel={cfg.crowdfundLabel}
              usdRate={cfg.usdRate}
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

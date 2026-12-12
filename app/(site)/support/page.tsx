import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/site/PageHero";
import CampaignCard from "@/components/site/CampaignCard";
import SupportersWall from "@/components/site/SupportersWall";
import DonateForm from "@/components/forms/DonateForm";
import GiveAnywhere from "@/components/site/GiveAnywhere";
import { getSettings, getPageImages, getChildrenReached, CHILDREN_GOAL } from "@/lib/content";
import { getCampaigns, getSupporters, donateConfig } from "@/lib/donations";
import { waHref } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Support Our Mission",
  alternates: { canonical: "/support" },
  description:
    "Help bring hands-on robotics and STEM to children in Kenya. Give by M-Pesa (in Kenya or from abroad), card or bank transfer — or donate equipment — towards a specific goal or where it's needed most.",
};

export default async function SupportPage() {
  const [settings, pageImages, campaigns, supporters, reached] = await Promise.all([
    getSettings(),
    getPageImages(),
    getCampaigns(),
    getSupporters(12),
    getChildrenReached(),
  ]);
  const cfg = donateConfig(settings);
  const open = campaigns.filter((c) => c.status === "ACTIVE");

  return (
    <>
      <PageHero bg={pageImages["support_hero"]?.url || null}>
        <p className="breadcrumb">
          <Link href="/">Home</Link> » Support
        </p>
        <h1>Support the mission</h1>
        <p>
          Every child deserves the moment they realise <em>they</em> could build a robot. Your support
          puts real tools, real robots and real mentors in front of children who&apos;d never otherwise
          touch them.
        </p>
        <div className="hero-ctas">
          <a href="#give" className="btn btn--primary">Give now</a>
          {open.length > 0 && <a href="#goals" className="btn btn--light">See what we&apos;re working towards</a>}
        </div>
      </PageHero>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Where your support goes</span>
            <h2>Hands-on STEM for children who need it most</h2>
            <p>
              We&apos;ve reached {reached.toLocaleString("en-US")} children so far on our way to{" "}
              {CHILDREN_GOAL.toLocaleString("en-US")}. Here&apos;s what your gift makes possible.
            </p>
          </div>
          <div className="grid grid--3">
            <div className="card">
              <div className="icon">🤖</div>
              <h3>Robot visits</h3>
              <p>Transport, robots and kits for free hands-on sessions at children&apos;s homes and community centres.</p>
            </div>
            <div className="card">
              <div className="icon">🛠️</div>
              <h3>Equipment for the lab</h3>
              <p>Tools like 3D printers, components and kits so learners can design and build, not just watch.</p>
            </div>
            <div className="card">
              <div className="icon">🎓</div>
              <h3>Places for learners</h3>
              <p>Sponsored seats in classes and competitions for talented children whose families can&apos;t pay.</p>
            </div>
          </div>
        </div>
      </section>

      {campaigns.length > 0 && (
        <section className="section section--alt" id="goals">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">What we&apos;re working towards</span>
              <h2>Give towards something specific</h2>
              <p>Pick a goal and watch it come together — we share photos once each one is in use.</p>
            </div>
            <div className="camp-grid">
              {campaigns.map((c) => (
                <CampaignCard key={c.id} c={c} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section" id="give">
        <div className="container donate-layout">
          <div>
            <span className="eyebrow">Give</span>
            <h2>Make a gift</h2>
            <p>
              Choose a goal (or leave it to us), pick how you&apos;d like to pay, and we&apos;ll email you a
              thank-you once your gift is confirmed.
            </p>
            <GiveAnywhere cfg={cfg} />
            <DonateForm
              campaigns={open.map((c) => ({ id: c.id, title: c.title, needs: c.needs.filter((n) => !n.done) }))}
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
          <aside className="donate-aside">
            <h3>Other ways to help</h3>
            <ul className="donate-ways">
              <li>
                <strong>🏢 Sponsor as a company</strong>
                <p>Back an event, a robot visit or a whole programme, with your brand alongside it.</p>
                <Link href="/partner">Partnership options →</Link>
              </li>
              <li>
                <strong>📦 Donate equipment</strong>
                <p>3D printers, laptops, tools, components and kits all go straight into learners&apos; hands.</p>
                <a href={`mailto:${settings.emailPartners}`}>{settings.emailPartners}</a>
              </li>
              <li>
                <strong>🙋 Volunteer your skills</strong>
                <p>Engineers, makers and teachers — help at a visit or mentor a team.</p>
                <a href={`mailto:${settings.emailPartners}?subject=${encodeURIComponent("Volunteering")}`}>Get in touch →</a>
              </li>
              <li>
                <strong>📣 Share the mission</strong>
                <p>Tell a friend, a school or an employer about what we do.</p>
                <Link href="/impact">See our impact →</Link>
              </li>
            </ul>
          </aside>
        </div>
      </section>

      {supporters.length > 0 && (
        <section className="section section--alt">
          <div className="container" style={{ maxWidth: 900 }}>
            <div className="section-head">
              <span className="eyebrow">Thank you</span>
              <h2>Recent supporters</h2>
            </div>
            <SupportersWall supporters={supporters} />
          </div>
        </section>
      )}

      <section className="section">
        <div className="container support-faq" style={{ maxWidth: 820 }}>
          <span className="eyebrow">Questions</span>
          <h2>Good to know</h2>
          <details>
            <summary>How do I know my gift arrived?</summary>
            <p>
              We check every gift against our M-Pesa, PayPal or bank statement and email you once it&apos;s
              confirmed — usually within a day. Goal progress on this page only counts confirmed gifts.
            </p>
          </details>
          <details>
            <summary>What happens if a goal is reached?</summary>
            <p>
              We buy the item, put it to work and share photos. Anything above the goal goes to where
              it&apos;s needed most — usually robot visits.
            </p>
          </details>
          <details>
            <summary>I&apos;m outside Kenya — how can I give?</summary>
            <p>
              {cfg.mpesaIntl && (
                <>
                  Use a money-transfer app such as WorldRemit, Remitly or Sendwave and send to our M-Pesa number{" "}
                  <strong>{cfg.mpesaIntl}</strong>
                  {cfg.mpesaName && <> ({cfg.mpesaName})</>} — it works from South Africa, the UK, the US, Europe and
                  many more countries, in your own currency. Choose “From abroad” in the form for step-by-step help.{" "}
                </>
              )}
              {cfg.crowdfundUrl && (
                <>
                  You can also give by card through{" "}
                  <a href={cfg.crowdfundUrl} target="_blank" rel="noopener noreferrer">{cfg.crowdfundLabel}</a>.{" "}
                </>
              )}
              {cfg.paypalUrl
                ? "PayPal works too — balance or most debit and credit cards worldwide."
                : "PayPal is coming soon."}{" "}
              Not sure? Email <a href={`mailto:${settings.emailPartners}`}>{settings.emailPartners}</a> and we&apos;ll
              share the easiest option for your country.
            </p>
          </details>
          <details>
            <summary>Can my company give or sponsor?</summary>
            <p>
              Yes — see <Link href="/partner">partnership options</Link> or email{" "}
              <a href={`mailto:${settings.emailPartners}`}>{settings.emailPartners}</a>. We can provide
              acknowledgement letters and impact reports.
            </p>
          </details>
        </div>
      </section>
    </>
  );
}

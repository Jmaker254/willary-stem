"use client";

import { useActionState } from "react";
import { saveSettings } from "@/actions/admin/settings";
import { IDLE } from "@/lib/form";
import SubmitButton from "@/components/forms/SubmitButton";
import FormMessage from "@/components/forms/FormMessage";
import { MediaPicker } from "@/components/admin/MediaPicker";

const GROUPS: { title: string; fields: [string, string, string?][] }[] = [
  {
    title: "Identity",
    fields: [
      ["siteName", "Site name"],
      ["tagline", "Tagline"],
      ["regNo", "Registration number"],
    ],
  },
  {
    title: "Contact",
    fields: [
      ["phone", "Phone / WhatsApp"],
      ["email", "General email (hello@) — footer, contact page, Google"],
      ["emailClasses", "Classes email — bookings, payments, schedules"],
      ["emailEvents", "Events email — BuildFest, meetups, competitions"],
      ["emailShop", "Shop email — orders and delivery"],
      ["emailProjects", "Projects email — custom robots, PCB & IoT builds"],
      ["emailPartners", "Partners email — schools, sponsors, community visits"],
      ["location", "Location"],
    ],
  },
  {
    title: "Media",
    fields: [
      [
        "photosAlbumUrl",
        'Photos album link (Google Photos) — powers the "See more" buttons',
      ],
    ],
  },
  {
    title: "Press & Nina for brands",
    fields: [
      ["pressName", 'Press strip: where you were featured, e.g. Citizen TV (shows "As seen on …" on Home and Nina; leave empty to hide)'],
      ["pressUrl", "Press strip: link to the article or clip"],
      ["ninaTopTiktok", "Nina's best TikTok video — paste the video link (https://www.tiktok.com/@…/video/…). Plays on the Nina page and the media kit"],
      ["mediaKitPdf", "Media kit PDF link (optional) — adds a Download button on /nina/brands"],
    ],
  },
  {
    title: "Announcement bar",
    fields: [
      ["announceText", "Text (leave empty to hide the announcement bar)"],
      ["announceLink", "Link (path or URL)"],
      ["announceLinkLabel", "Link label"],
    ],
  },
  {
    title: "BuildFest 2026",
    fields: [
      ["buildFestDate", "Date text"],
      ["buildFestTime", "Time"],
      ["buildFestVenue", "Venue"],
      ["buildFestTicketKes", "Ticket price (KES)"],
      ["buildFestCapacity", "Capacity / registration cap (number)", "number"],
    ],
  },
  {
    title: "Class bookings",
    fields: [
      ["classPaybillNumber", "M-Pesa number — Pay Bill or phone number for Send Money (shown prominently on the payment step)"],
      [
        "classPayInfo",
        "Extra payment instructions (shown under the M-Pesa number)",
        "textarea",
      ],
    ],
  },
  {
    title: "Donations (/support page)",
    fields: [
      ["donateMpesaNumber", "M-Pesa number for donations (Send Money). Leave empty to use the class booking number"],
      ["donateMpesaName", "Name M-Pesa shows when sending (so donors can check they have the right number)"],
      ["donatePaypalUrl", "PayPal link, e.g. https://paypal.me/yourname (leave empty to hide PayPal)"],
      ["donateBankDetails", "Bank transfer details: bank, account name, account no., branch, SWIFT (leave empty to hide)", "textarea"],
      ["donateCrowdfundUrl", "Crowdfunding page link people already give through (e.g. M-Changa / GoFundMe). Leave empty to hide"],
      ["donateCrowdfundLabel", "Name of that crowdfunding page, e.g. M-Changa"],
      ["donateUsdRate", "Exchange rate for showing dollar amounts: KES per 1 USD (e.g. 129)"],
    ],
  },
  {
    title: "WRC 2027 — key dates (prices are under Content → WRC tickets)",
    fields: [
      ["wrcEarlyBirdEnds", "Early bird ends (e.g. 31 January 2027). Leave empty to hide"],
      ["wrcEarlyBirdNote", "What happens after early bird (e.g. school and visitor prices go up by 25%)"],
      ["wrcRegistrationCloses", "Registration closes (e.g. 20 February 2027). Leave empty to hide"],
    ],
  },
  {
    title: "Shop sale",
    fields: [
      ["shopSalePercent", "Sale: percent off every product (e.g. 10). Use 0 to switch the sale off."],
      ["shopSaleLabel", "Sale name shown in the shop banner (e.g. Launch sale)"],
      ["shopSaleEnds", "Last day of the sale, YYYY-MM-DD (optional: it switches off by itself after this day)"],
    ],
  },
  {
    title: "Academy (FAQ, class fees, call hours)",
    fields: [
      ["academyFaq", "Questions parents ask — one per line: Question | Answer", "textarea"],
      ["classFeeKes", "Class fee for families in Kenya (KES, numbers only, e.g. 7000)"],
      ["classFeeUsd", "Class fee for families outside Kenya (USD, numbers only, e.g. 100)"],
      [
        "callHours",
        "Call hours in Nairobi time, one per line, e.g. Mon-Fri 18:00-21:00 or Sat 09:00-13:00. Block a day with: off 2026-12-25",
        "textarea",
      ],
    ],
  },
  {
    title: "Social links",
    fields: [
      ["social.tiktok", "TikTok URL"],
      ["social.instagram", "Instagram URL"],
      ["social.youtube", "YouTube URL"],
      ["social.x", "X (Twitter) URL"],
      ["social.facebook", "Facebook URL"],
      ["social.linkedin", "LinkedIn URL"],
    ],
  },
];

export default function SettingsForm({
  values,
}: {
  values: Record<string, string>;
}) {
  const [state, action] = useActionState(saveSettings, IDLE);
  return (
    <form action={action} className="admin-form">
      <div className="panel">
        <h2>Logo</h2>
        <p className="hint" style={{ marginTop: 0 }}>
          Replaces the ⬡ mark in the header and footer. Use a transparent PNG or
          SVG, ideally ~40&nbsp;px tall. Leave empty to keep the default mark.
        </p>
        <MediaPicker
          name="logoUrl"
          defaultValue={values.logoUrl ?? ""}
          accept="image/png,image/svg+xml,image/webp,image/jpeg"
        />
      </div>

      {GROUPS.map((g) => (
        <div className="panel" key={g.title}>
          <h2>{g.title}</h2>
          {g.title === "Social links" && (
            <p className="hint" style={{ marginTop: 0 }}>
              Leave a field blank to hide that icon on the site.
            </p>
          )}
          {g.fields.map(([name, label, type]) => (
            <div className="field" key={name}>
              <label htmlFor={`set-${name}`}>{label}</label>
              {type === "textarea" ? (
                <textarea
                  id={`set-${name}`}
                  name={name}
                  rows={4}
                  defaultValue={values[name] ?? ""}
                />
              ) : (
                <input
                  id={`set-${name}`}
                  name={name}
                  type={type === "number" ? "number" : "text"}
                  defaultValue={values[name] ?? ""}
                />
              )}
            </div>
          ))}
        </div>
      ))}
      <div className="inline-actions">
        <SubmitButton className="btn btn--primary">Save settings</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

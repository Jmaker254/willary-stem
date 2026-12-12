/**
 * Call availability, time zones and countries for the "Book a call" flow.
 * Pure functions — used by the server (validation, emails, admin) and the
 * browser (showing slots in the visitor's own time).
 *
 * Availability is written by staff in Nairobi time (EAT, UTC+3, no DST):
 *   Mon-Fri 18:00-21:00
 *   Sat 09:00-13:00
 *   off 2026-12-25
 */

export const NAIROBI = "Africa/Nairobi";
export const SLOT_MINUTES = 30;
/** How far ahead people can book, and the minimum notice. */
export const BOOK_DAYS = 21;
export const MIN_NOTICE_MIN = 180;

const DAY_INDEX: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface HoursRule {
  days: number[]; // 0 = Sunday
  start: number; // minutes after midnight, Nairobi
  end: number;
}
export interface Hours {
  rules: HoursRule[];
  off: string[]; // "YYYY-MM-DD" (Nairobi)
}

const toMin = (hm: string) => {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
};

function parseDays(spec: string): number[] | null {
  const out = new Set<number>();
  for (const part of spec.split(/[,\s]+/).filter(Boolean)) {
    const range = part.split("-");
    const a = DAY_INDEX[range[0]?.slice(0, 3)];
    if (a === undefined) return null;
    if (range.length === 1) {
      out.add(a);
      continue;
    }
    const b = DAY_INDEX[range[1]?.slice(0, 3)];
    if (b === undefined) return null;
    for (let d = a; ; d = (d + 1) % 7) {
      out.add(d);
      if (d === b) break;
    }
  }
  return out.size ? [...out] : null;
}

/** Parse the Settings text. Lines that don't make sense are skipped. */
export function parseHours(text: string): Hours {
  const rules: HoursRule[] = [];
  const off: string[] = [];
  for (const raw of (text || "").split(/\r?\n/)) {
    const line = raw.trim().toLowerCase();
    if (!line || line.startsWith("#")) continue;
    const o = line.match(/^off\s+(\d{4}-\d{2}-\d{2})$/);
    if (o) {
      off.push(o[1]);
      continue;
    }
    const m = line.match(/^(.+?)\s+(\d{1,2}:\d{2})\s*(?:-|–|to)\s*(\d{1,2}:\d{2})$/);
    if (!m) continue;
    const days = parseDays(m[1]);
    const start = toMin(m[2]);
    const end = toMin(m[3]);
    if (!days || !(end > start) || end > 24 * 60) continue;
    rules.push({ days, start, end });
  }
  return { rules, off };
}

/** Readable summary of the hours, e.g. "Mon–Fri 6:00 pm – 9:00 pm". */
export function describeHours(h: Hours): string[] {
  const t = (min: number) => {
    const hh = Math.floor(min / 60);
    const mm = String(min % 60).padStart(2, "0");
    return `${((hh + 11) % 12) + 1}:${mm} ${hh < 12 ? "am" : "pm"}`;
  };
  return h.rules.map((r) => {
    const sorted = [...r.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    const contiguous = sorted.every((d, i) => i === 0 || d === (sorted[i - 1] + 1) % 7);
    const days =
      sorted.length > 2 && contiguous
        ? `${DAY_NAMES[sorted[0]]}–${DAY_NAMES[sorted[sorted.length - 1]]}`
        : sorted.map((d) => DAY_NAMES[d]).join(", ");
    return `${days} ${t(r.start)} – ${t(r.end)}`;
  });
}

/** "YYYY-MM-DD" of an instant, in Nairobi. */
export function nairobiDay(d: Date): string {
  return new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
}

/**
 * Bookable slot start times (UTC instants) for the next BOOK_DAYS days.
 * `taken` = start times already held by other calls.
 */
export function generateSlots(h: Hours, now: Date, taken: Date[] = []): Date[] {
  const takenSet = new Set(taken.map((t) => Math.round(t.getTime() / 60_000)));
  const earliest = now.getTime() + MIN_NOTICE_MIN * 60_000;
  const out: Date[] = [];
  const startDay = new Date(`${nairobiDay(now)}T12:00:00+03:00`);
  for (let i = 0; i <= BOOK_DAYS; i++) {
    const noon = new Date(startDay.getTime() + i * 86_400_000);
    const day = nairobiDay(noon);
    if (h.off.includes(day)) continue;
    const dow = noon.getUTCDay();
    const mins = new Set<number>();
    for (const r of h.rules) {
      if (!r.days.includes(dow)) continue;
      for (let m = r.start; m + SLOT_MINUTES <= r.end; m += SLOT_MINUTES) mins.add(m);
    }
    for (const m of [...mins].sort((a, b) => a - b)) {
      const hh = String(Math.floor(m / 60)).padStart(2, "0");
      const mm = String(m % 60).padStart(2, "0");
      const at = new Date(`${day}T${hh}:${mm}:00+03:00`);
      if (at.getTime() < earliest) continue;
      if (takenSet.has(Math.round(at.getTime() / 60_000))) continue;
      out.push(at);
    }
  }
  return out;
}

// --- time zones -------------------------------------------------------------

export function isValidTimeZone(tz: string): boolean {
  if (!tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** "New York" from "America/New_York". */
export function tzCity(tz: string): string {
  return (tz.split("/").pop() || tz).replace(/_/g, " ");
}

/** Short zone name, e.g. "EST", "GMT+1", "EAT". */
export function tzAbbr(d: Date, tz: string): string {
  try {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" })
      .formatToParts(d)
      .find((x) => x.type === "timeZoneName")?.value;
    if (tz === NAIROBI) return "EAT";
    return p || "";
  } catch {
    return "";
  }
}

export function formatTime(d: Date, tz: string): string {
  return d.toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).toLowerCase();
}

export function formatDay(d: Date, tz: string): string {
  return d.toLocaleDateString("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short" });
}

/** "Tue 16 Dec, 11:00 am" in the given zone. */
export function formatSlot(d: Date, tz: string): string {
  return `${formatDay(d, tz)}, ${formatTime(d, tz)}`;
}

/** "Tue 16 Dec, 7:00 pm Nairobi time" + the client's own time when different. */
export function bothTimes(d: Date, tz: string | null | undefined): { nairobi: string; local: string | null } {
  const nairobi = `${formatSlot(d, NAIROBI)} (Nairobi, EAT)`;
  if (!tz || tz === NAIROBI || !isValidTimeZone(tz)) return { nairobi, local: null };
  const same = formatSlot(d, tz) === formatSlot(d, NAIROBI);
  return { nairobi, local: same ? null : `${formatSlot(d, tz)} (${tzCity(tz)} time${tzAbbr(d, tz) ? `, ${tzAbbr(d, tz)}` : ""})` };
}

// --- countries ----------------------------------------------------------------

/** ISO 3166-1 alpha-2 codes; names come from Intl.DisplayNames. */
export const COUNTRY_CODES = (
  "AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PS PA PG PY PE PH PL PT PR QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW"
).split(" ");

/** Shown first in the list: where most families come from. */
export const COMMON_COUNTRIES = ["KE", "UG", "TZ", "RW", "US", "GB", "CA", "AE", "NG", "ZA"];

export function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export function isCountry(code: string): boolean {
  return COUNTRY_CODES.includes(code);
}

const TZ_COUNTRY: Record<string, string> = {
  "Africa/Nairobi": "KE", "Africa/Kampala": "UG", "Africa/Dar_es_Salaam": "TZ", "Africa/Kigali": "RW",
  "Africa/Lagos": "NG", "Africa/Johannesburg": "ZA", "Africa/Addis_Ababa": "ET", "Africa/Cairo": "EG",
  "Africa/Accra": "GH", "Africa/Lusaka": "ZM", "Africa/Harare": "ZW", "Africa/Mogadishu": "SO",
  "Africa/Bujumbura": "BI", "Africa/Juba": "SS", "Africa/Khartoum": "SD", "Africa/Kinshasa": "CD",
  "Africa/Lubumbashi": "CD", "Europe/London": "GB", "Europe/Dublin": "IE", "Europe/Berlin": "DE",
  "Europe/Paris": "FR", "Europe/Amsterdam": "NL", "Europe/Stockholm": "SE", "Europe/Oslo": "NO",
  "Europe/Rome": "IT", "Europe/Madrid": "ES", "Europe/Zurich": "CH", "Asia/Dubai": "AE",
  "Asia/Riyadh": "SA", "Asia/Qatar": "QA", "Asia/Kolkata": "IN", "Asia/Calcutta": "IN",
  "Asia/Shanghai": "CN", "Asia/Tokyo": "JP", "Asia/Singapore": "SG", "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU", "Australia/Perth": "AU", "Australia/Brisbane": "AU", "Pacific/Auckland": "NZ",
  "America/Toronto": "CA", "America/Vancouver": "CA", "America/Edmonton": "CA", "America/Winnipeg": "CA",
  "America/Halifax": "CA", "America/Sao_Paulo": "BR", "America/Mexico_City": "MX",
};

/** Best guess of the visitor's country from their time zone (or language). */
export function guessCountry(tz: string, lang?: string): string {
  if (TZ_COUNTRY[tz]) return TZ_COUNTRY[tz];
  if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Indiana|Kentucky|Boise)/.test(tz) || tz === "Pacific/Honolulu")
    return "US";
  const region = lang?.split("-")[1]?.toUpperCase();
  return region && isCountry(region) ? region : "";
}

// --- fees -----------------------------------------------------------------------

export interface Fee {
  amount: number;
  currency: "KES" | "USD";
  label: string; // "KES 7,000"
}

export function feeFor(country: string, feeKes: string, feeUsd: string): Fee | null {
  if (!country) return null;
  if (country === "KE") {
    const n = Number(String(feeKes).replace(/[^\d]/g, ""));
    return n > 0 ? { amount: n, currency: "KES", label: `KES ${n.toLocaleString("en-US")}` } : null;
  }
  const n = Number(String(feeUsd).replace(/[^\d]/g, ""));
  return n > 0 ? { amount: n, currency: "USD", label: `USD ${n.toLocaleString("en-US")}` } : null;
}

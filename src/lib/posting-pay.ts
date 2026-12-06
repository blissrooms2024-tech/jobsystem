// Posting Agent pay rules — the one place they live, so payroll preview,
// job completion and the job pages all agree.
//
// 1. FB posting: counted by DAY (one per person per day, extra posts the
//    same day don't count). A full calendar month with >= 28 days done
//    pays a flat RM150; otherwise RM5 per day.
// 2. Weekly bonus: every Monday–Sunday week that sits fully inside the
//    pay period with FB done on all 7 days adds RM5. A week that crosses
//    into the previous/next month doesn't count.
// 3. Mudah / iBilik (job types with "requires post link"): RM1 for each
//    DIFFERENT link submitted, at most 5 links (RM5) per job. Jobs before
//    LINK_RULE_FROM keep the old flat rate (those only ever had 1 link
//    field, and were paid RM5 each).

export const FB_DAILY_PAY = 5;
export const FB_MONTHLY_FLAT = 150;
export const FB_FLAT_MIN_DAYS = 28;
export const WEEK_BONUS = 5;
export const LINK_PAY = 1;
export const LINK_MAX = 5;
export const LINK_RULE_FROM = "2026-12-01";
export const LEGACY_LINK_JOB_PAY = 5;

export function isFbJobType(typeName: string | null | undefined, title?: string | null): boolean {
  const re = /fb|facebook/i;
  if (typeName) return re.test(typeName);
  return !!title && re.test(title);
}

// Tracking params that make the same post look like a different link.
const TRACKING_PARAMS = /^(utm_.*|fbclid|gclid|mibextid|ref|ref_src|share|si)$/i;

function normalizeLink(raw: string): string | null {
  let s = raw.trim().replace(/[),.;]+$/, "");
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) {
    // Allow "www.mudah.my/..." or "mudah.my/..." pasted without the scheme.
    if (/^[\w-]+(\.[\w-]+)+\//.test(s)) s = `https://${s}`;
    else return null;
  }
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    return null;
  }
  if (!url.hostname.includes(".")) return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, "");
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const params = [...url.searchParams.entries()]
    .filter(([k]) => !TRACKING_PARAMS.test(k))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  return `${host}${path}${params ? `?${params}` : ""}`;
}

/** Splits the stored post-link text (one link per line, or space/comma separated). */
export function splitPostLinks(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/[\s,，]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** The links as entered, de-duplicated — a repeated link only shows once. */
export function distinctPostLinks(text: string | null | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of splitPostLinks(text)) {
    const key = normalizeLink(raw);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  }
  return out;
}

/** Number of different links that count for pay (capped at LINK_MAX). */
export function countPaidLinks(text: string | null | undefined): number {
  return Math.min(LINK_MAX, distinctPostLinks(text).length);
}

export function linkJobPay(postLink: string | null | undefined, schedDate: string): number {
  if (schedDate < LINK_RULE_FROM) return LEGACY_LINK_JOB_PAY;
  return countPaidLinks(postLink) * LINK_PAY;
}

function parseISO(d: string): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

function toISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDaysISO(d: string, n: number): string {
  const x = parseISO(d);
  x.setUTCDate(x.getUTCDate() + n);
  return toISO(x);
}

export function isFullCalendarMonth(periodStart: string, periodEnd: string): boolean {
  if (periodStart.slice(0, 7) !== periodEnd.slice(0, 7)) return false;
  if (!periodStart.endsWith("-01")) return false;
  const [y, m] = periodStart.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Number(periodEnd.slice(8, 10)) === last;
}

/** Monday–Sunday weeks lying fully inside [periodStart, periodEnd]. */
export function fullWeeksInPeriod(periodStart: string, periodEnd: string): { start: string; end: string }[] {
  const weeks: { start: string; end: string }[] = [];
  const dow = parseISO(periodStart).getUTCDay(); // 0 = Sunday
  let monday = addDaysISO(periodStart, (1 - dow + 7) % 7);
  while (true) {
    const sunday = addDaysISO(monday, 6);
    if (sunday > periodEnd) break;
    weeks.push({ start: monday, end: sunday });
    monday = addDaysISO(monday, 7);
  }
  return weeks;
}

export type PostingJob = {
  schedDate: string;
  kind: "fb" | "link" | "other";
  pay: string | number | null;
  postLink?: string | null;
};

export type PostingPay = {
  fbDays: number;
  fbPay: number;
  fbFlat: boolean;
  linkJobs: number;
  links: number;
  linkPay: number;
  otherJobs: number;
  otherPay: number;
  fullWeeks: number;
  weekBonus: number;
  jobsCount: number;
  /** Everything except the weekly bonus. */
  jobsPay: number;
  hasPostingJobs: boolean;
};

export function computePostingPay(periodStart: string, periodEnd: string, list: PostingJob[]): PostingPay {
  const fbDates = new Set<string>();
  let linkJobs = 0;
  let links = 0;
  let linkPay = 0;
  let otherJobs = 0;
  let otherPay = 0;

  for (const j of list) {
    if (j.kind === "fb") {
      fbDates.add(j.schedDate);
    } else if (j.kind === "link") {
      linkJobs += 1;
      if (j.schedDate >= LINK_RULE_FROM) links += countPaidLinks(j.postLink);
      linkPay += linkJobPay(j.postLink, j.schedDate);
    } else {
      otherJobs += 1;
      otherPay += Number(j.pay) || 0;
    }
  }

  const fbDays = fbDates.size;
  const fbFlat = fbDays >= FB_FLAT_MIN_DAYS && isFullCalendarMonth(periodStart, periodEnd);
  const fbPay = fbFlat ? FB_MONTHLY_FLAT : fbDays * FB_DAILY_PAY;

  let fullWeeks = 0;
  for (const w of fullWeeksInPeriod(periodStart, periodEnd)) {
    let ok = true;
    for (let d = w.start; d <= w.end; d = addDaysISO(d, 1)) {
      if (!fbDates.has(d)) {
        ok = false;
        break;
      }
    }
    if (ok) fullWeeks += 1;
  }

  return {
    fbDays,
    fbPay,
    fbFlat,
    linkJobs,
    links,
    linkPay,
    otherJobs,
    otherPay,
    fullWeeks,
    weekBonus: fullWeeks * WEEK_BONUS,
    jobsCount: fbDays + linkJobs + otherJobs,
    jobsPay: fbPay + linkPay + otherPay,
    hasPostingJobs: fbDays > 0 || linkJobs > 0,
  };
}

/** One-line breakdown for the payslip note, e.g. "FB 27天 RM135 · …". */
export function postingPayNote(p: PostingPay): string {
  const parts: string[] = [];
  if (p.fbDays > 0) {
    parts.push(
      p.fbFlat
        ? `FB ${p.fbDays}天（满${FB_FLAT_MIN_DAYS}天）RM${FB_MONTHLY_FLAT}`
        : `FB ${p.fbDays}天 × RM${FB_DAILY_PAY} = RM${p.fbPay}`,
    );
  }
  if (p.linkJobs > 0) {
    parts.push(`Mudah/iBilik ${p.linkJobs}单${p.links > 0 ? ` ${p.links}个link` : ""} RM${p.linkPay}`);
  }
  if (p.otherJobs > 0) parts.push(`其他 ${p.otherJobs}单 RM${p.otherPay}`);
  if (p.fbDays > 0) parts.push(`全周Bonus ${p.fullWeeks}周 RM${p.weekBonus}（津贴）`);
  return parts.join(" · ");
}

/** English version of postingPayNote, for the payroll page in English mode. */
export function postingPayNoteEn(p: PostingPay): string {
  const parts: string[] = [];
  if (p.fbDays > 0) {
    parts.push(
      p.fbFlat
        ? `FB ${p.fbDays} days (${FB_FLAT_MIN_DAYS}+ days) RM${FB_MONTHLY_FLAT}`
        : `FB ${p.fbDays} days × RM${FB_DAILY_PAY} = RM${p.fbPay}`,
    );
  }
  if (p.linkJobs > 0) {
    parts.push(`Mudah/iBilik ${p.linkJobs} jobs${p.links > 0 ? ` ${p.links} links` : ""} RM${p.linkPay}`);
  }
  if (p.otherJobs > 0) parts.push(`Other ${p.otherJobs} jobs RM${p.otherPay}`);
  if (p.fbDays > 0) parts.push(`Full-week bonus ${p.fullWeeks} wk RM${p.weekBonus} (allowance)`);
  return parts.join(" · ");
}

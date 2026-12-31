export type RuleKind = "birthday" | "renewal";
export type Rule = { kind: RuleKind; language: "en" | "kn"; days_before: number; audience?: "language" | "all" };
export type ContactDates = { id: string; language: string; whatsapp_opt_in: boolean; opted_out_at: string | null; birth_date: string | null; membership_expires_on: string | null };

/** Today's date in India (YYYY-MM-DD), whatever the server clock's zone. */
export function istToday(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
export function istHour(now: Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hour12: false }).format(now)) % 24;
}
const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export function isBirthdayToday(birth: string, today: string): boolean {
  const [by, bm, bd] = birth.split("-").map(Number); const [ty, tm, td] = today.split("-").map(Number);
  if (by >= ty && birth > today) return false; // born in the future
  if (bm === 2 && bd === 29 && !isLeap(ty)) return tm === 2 && td === 28;
  return bm === tm && bd === td;
}
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000);
}

/** Contacts a rule should message today, each with the key that makes the message once-only. */
export function dueContacts(rule: Rule, contacts: ContactDates[], today: string): { id: string; run_key: string }[] {
  const out: { id: string; run_key: string }[] = [];
  for (const c of contacts) {
    if (!c.whatsapp_opt_in || c.opted_out_at) continue;
    if (rule.audience !== "all" && c.language !== rule.language) continue; // "all" = a bilingual template for everyone
    if (rule.kind === "birthday") { if (c.birth_date && isBirthdayToday(c.birth_date, today)) out.push({ id: c.id, run_key: today.slice(0, 4) }); }
    else if (c.membership_expires_on && daysBetween(today, c.membership_expires_on) === rule.days_before) out.push({ id: c.id, run_key: c.membership_expires_on });
  }
  return out;
}
/** Only send between 9am and 8pm India time. */
export const inSendWindow = (now: Date) => { const h = istHour(now); return h >= 9 && h < 20; };

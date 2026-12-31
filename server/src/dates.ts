/** Accepts 2027-01-31, 31/01/2027, 31-01-2027 and Excel serial numbers. Returns YYYY-MM-DD or null. */
export function parseDate(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  const iso = (y: number, m: number, d: number) => {
    const t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d && y >= 1900 && y <= 2100 ? t.toISOString().slice(0, 10) : null;
  };
  if (v instanceof Date) return Number.isNaN(+v) ? null : iso(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  if (typeof v === "number" || /^\d{5}$/.test(String(v).trim())) {
    const n = Number(v); if (!(n > 20000 && n < 80000)) return null;
    return new Date(Math.round((n - 25569) * 86400000)).toISOString().slice(0, 10);
  }
  const s = String(v).trim(); let m;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) return iso(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s))) return iso(+m[3], +m[2], +m[1]);
  return null;
}

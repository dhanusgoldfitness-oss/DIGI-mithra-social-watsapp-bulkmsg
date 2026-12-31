/** Normalise to WhatsApp wa_id form: digits only, country code first, no "+". Returns null if it can't be a real number. */
export function normalizePhone(input: unknown): string | null {
  let d = String(input ?? "").replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  d = d.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);       // 09876543210
  if (d.length === 10 && /^[6-9]/.test(d)) d = "91" + d;          // Indian mobile without country code
  return d.length >= 11 && d.length <= 15 && !d.startsWith("0") ? d : null;
}

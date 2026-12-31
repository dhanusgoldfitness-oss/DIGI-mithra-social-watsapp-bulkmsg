export type ParamSpec = { source: "contact_name"; fallback?: string } | { source: "static"; value: string };
export type MediaType = "image" | "video" | "document";
export type ContactLite = { display_name?: string | null };

/** Meta rejects newlines/tabs and 4+ consecutive spaces in text parameters; max 1024 chars. */
export function cleanText(v: string): string {
  return v.replace(/\s+/g, " ").trim().slice(0, 1024);
}

export function resolveParams(specs: ParamSpec[], contact: ContactLite): string[] | { error: string } {
  const out: string[] = [];
  for (const [i, spec] of specs.entries()) {
    const raw = spec.source === "static" ? spec.value : (contact.display_name?.trim() || spec.fallback || "there");
    const text = cleanText(raw ?? "");
    if (!text) return { error: `Parameter {{${i + 1}}} is empty for this contact` };
    out.push(text);
  }
  return out;
}

export function buildComponents(specs: ParamSpec[], contact: ContactLite, media?: { url: string; type: MediaType } | null): any[] | { error: string } {
  const components: any[] = [];
  if (media?.url) components.push({ type: "header", parameters: [{ type: media.type, [media.type]: { link: media.url } }] });
  if (specs.length) {
    const values = resolveParams(specs, contact);
    if (!Array.isArray(values)) return values;
    components.push({ type: "body", parameters: values.map(text => ({ type: "text", text })) });
  }
  return components;
}

/** Count {{n}} placeholders in a template body, e.g. "Hi {{1}}, {{2}}" -> 2 (highest index). */
export function countBodyParams(bodyText: string): number {
  const nums = [...bodyText.matchAll(/\{\{(\d+)\}\}/g)].map(m => Number(m[1]));
  return nums.length ? Math.max(...nums) : 0;
}

/** The language code Meta expects for the template: an explicit exact code wins, else en/kn. */
export function metaLanguageCode(c: { template_language_code?: string | null; language: string }): string {
  return c.template_language_code || c.language;
}

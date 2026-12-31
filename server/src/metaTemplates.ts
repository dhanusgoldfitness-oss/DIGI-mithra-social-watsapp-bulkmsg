export type TemplateInfo = {
  name: string; language: string; category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  body: string; body_params: number; header_format: "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT";
  header_params: number; footer: string | null; buttons: string[]; has_dynamic_buttons: boolean;
};

const countVars = (s: string | undefined) => new Set((s ?? "").match(/\{\{\d+\}\}/g) ?? []).size;

/** Turn Meta's message_templates payload into what the composer needs. Only APPROVED templates are kept. */
export function parseTemplates(data: any[]): TemplateInfo[] {
  return (data ?? [])
    .filter(t => t?.status === "APPROVED" && t.name && t.language)
    .map((t): TemplateInfo => {
      const comps: any[] = t.components ?? [];
      const body = comps.find(c => c.type === "BODY");
      const header = comps.find(c => c.type === "HEADER");
      const footer = comps.find(c => c.type === "FOOTER");
      const buttons = comps.find(c => c.type === "BUTTONS")?.buttons ?? [];
      return {
        name: t.name, language: t.language, category: t.category,
        body: body?.text ?? "", body_params: countVars(body?.text),
        header_format: (header?.format as TemplateInfo["header_format"]) ?? "NONE",
        header_params: header?.format === "TEXT" ? countVars(header.text) : 0,
        footer: footer?.text ?? null,
        buttons: buttons.map((b: any) => b.text).filter(Boolean),
        // URL buttons with a {{1}} suffix and COPY_CODE need a runtime value this app doesn't send yet.
        has_dynamic_buttons: buttons.some((b: any) => (b.type === "URL" && /\{\{\d+\}\}/.test(b.url ?? "")) || b.type === "COPY_CODE" || b.type === "FLOW"),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.language.localeCompare(b.language));
}

/** Can this app send the template as-is? Returns a plain-language reason when it cannot. */
export function unsupportedReason(t: TemplateInfo): string | null {
  if (t.category === "AUTHENTICATION") return "One-time-code templates aren't supported";
  if (t.has_dynamic_buttons) return "Has a button that needs a per-message value";
  if (t.header_params > 0) return "Text header with a variable isn't supported yet";
  return null;
}

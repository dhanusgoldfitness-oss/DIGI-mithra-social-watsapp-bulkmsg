/** Text the customer actually sent, whichever way they sent it (typed, button tap, list pick, media caption). */
export function bodyOf(m: any): string {
  switch (m?.type) {
    case "text": return String(m.text?.body ?? "");
    case "button": return String(m.button?.text ?? m.button?.payload ?? "");
    case "interactive": return String(m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "");
    case "image": case "video": case "document": return String(m[m.type]?.caption ?? "") || `[${m.type}]`;
    case "audio": return "[voice message]";
    case "location": return "[location]";
    case "sticker": return "[sticker]";
    case "reaction": return "";
    default: return m?.type ? `[${m.type}]` : "";
  }
}

const OPT_OUT = new Set(["STOP", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "STOP PROMOTIONS", "STOP ALL", "OPT OUT", "OPTOUT"]);

/** True when the whole message is an opt-out request. Typed text and button taps both count. */
export function isOptOut(text: string): boolean {
  return OPT_OUT.has(text.trim().replace(/[.!?,]+$/g, "").replace(/\s+/g, " ").toUpperCase());
}

export function receivedAt(m: any): string {
  const t = Number(m?.timestamp);
  return Number.isFinite(t) && t > 0 ? new Date(t * 1000).toISOString() : new Date().toISOString();
}

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

/** "Install app" button for the sidebar. Shows only when the browser can install the app and it is not installed yet. */
export default function InstallApp() {
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(isStandalone());
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as InstallEvent); };
    const onInstalled = () => { setInstalled(true); setEvt(null); setHelp(false); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (installed) return null;
  const ios = isIos();
  if (!evt && !ios) return null; // browser has nothing to offer (already installed, or unsupported)

  const click = async () => {
    if (evt) { await evt.prompt(); await evt.userChoice.catch(() => {}); setEvt(null); }
    else setHelp(true);
  };

  return <>
    <button type="button" className="install-btn" onClick={click}><Download size={16} /> Install app</button>
    {help && <div className="install-help" role="dialog" aria-label="Install on iPhone">
      <button type="button" className="install-x" onClick={() => setHelp(false)} aria-label="Close"><X size={16} /></button>
      <b>Install on iPhone or iPad</b>
      <ol>
        <li>Open this page in <b>Safari</b>.</li>
        <li>Tap the <Share size={14} style={{ verticalAlign: "-2px" }} /> <b>Share</b> button.</li>
        <li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li>
      </ol>
    </div>}
  </>;
}

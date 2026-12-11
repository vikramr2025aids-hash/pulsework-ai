import { useEffect, useState } from "react";
import { CheckCircle2, X, WifiOff } from "lucide-react";

export default function SystemBanner() {
  const [online, setOnline] = useState(navigator.onLine);
  const [visible, setVisible] = useState(import.meta.env.VITE_SYSTEM_BANNER !== "false");

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className={`system-banner ${online ? "system-banner--ok" : "system-banner--offline"}`} role="status">
      <span className="system-banner__message">
        {online ? <CheckCircle2 size={14} /> : <WifiOff size={14} />}
        {online ? "All systems operational" : "You're offline — changes may not sync"}
      </span>
      <span className="system-banner__separator" aria-hidden="true">·</span>
      <span className="system-banner__detail">
        {online ? "Your workspace is up to date" : "Check your connection"}
      </span>
      <button className="icon-button system-banner__close" onClick={() => setVisible(false)} aria-label="Dismiss system status">
        <X size={14} />
      </button>
    </div>
  );
}

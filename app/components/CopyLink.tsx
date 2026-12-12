import { useState } from "react";

export default function CopyLink({ path, className }: { path?: string; className: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button className={className} type="button" aria-live="polite" onClick={async () => {
      const url = new URL(location.pathname, location.origin);
      url.hash = path ?? location.hash;
      try {
        await navigator.clipboard.writeText(url.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        window.prompt("Copy this link", url.href);
      }
    }}>{copied ? "Copied ✓" : "Copy link"}</button>
  );
}

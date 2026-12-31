import { useState } from "react";

const shapes = {
  link: <><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></>,
  text: <><rect x="9" y="9" width="12" height="12" rx="2.5" /><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" /></>,
  done: <path d="m5 12.5 4.5 4.5L19 7.5" />,
};

export function CopyIcon({ shape }: { shape: keyof typeof shapes }) {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[shape]}</svg>;
}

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
    }}><CopyIcon shape={copied ? "done" : "link"} />{copied ? "Copied" : "Copy link"}</button>
  );
}

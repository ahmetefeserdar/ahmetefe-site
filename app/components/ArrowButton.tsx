import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./ArrowButton.module.css";

const paths = {
  right: "M4 10h12M11 5l5 5-5 5",
  left: "M16 10H4M9 5l-5 5 5 5",
  down: "M10 4v12M5 11l5 5 5-5",
  up: "M10 16V4M5 9l5-5 5 5",
  external: "M5.500 14.500l9-9M7.500 5.500h7v7",
};
type Arrow = keyof typeof paths;
const Icon = ({ arrow }: { arrow: Arrow }) => <svg viewBox="0 0 20 20" aria-hidden="true"><path d={paths[arrow]} /></svg>;

// The arrow says where the click leads: another page, another site, or along this one.
export default function ArrowButton({ href, onClick, arrow, look = "solid", expanded, children }: {
  href?: string; onClick?: () => void; arrow?: Arrow; look?: "solid" | "outline" | "small" | "back"; expanded?: boolean; children: ReactNode;
}) {
  const external = !!href && /^https?:/.test(href);
  const direction = arrow ?? (look === "back" ? "left" : external ? "external" : "right");
  const props = { className: styles.button, "data-arrow": direction, "data-look": look };
  const content = <>
    <span className={styles.label}>{children}</span>
    {external && <span className="sr-only"> (opens in a new tab)</span>}
    <span className={styles.disc} aria-hidden="true"><Icon arrow={direction} /><Icon arrow={direction} /></span>
  </>;
  if (!href) return <button {...props} type="button" aria-expanded={expanded} onClick={onClick}>{content}</button>;
  if (external) return <a {...props} href={href} target="_blank" rel="noopener noreferrer">{content}</a>;
  if (/^(#|mailto:)/.test(href)) return <a {...props} href={href}>{content}</a>;
  return <Link {...props} href={href}>{content}</Link>;
}

export function RoundButton({ arrow, label, onClick, controls, shortcut }: { arrow: Arrow; label: string; onClick: () => void; controls?: string; shortcut?: string }) {
  return <button className={styles.round} type="button" aria-label={label} aria-controls={controls} aria-keyshortcuts={shortcut} onClick={onClick}><Icon arrow={arrow} /></button>;
}

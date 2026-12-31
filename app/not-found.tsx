import type { Metadata } from "next";

import ArrowButton from "./components/ArrowButton";

export const metadata: Metadata = {
  title: "Page not found | Ahmet Efe Serdar",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main className="not-found">
      <p className="not-found-kicker"><span>404 / Not found</span><span>ahmetefe.dev</span></p>
      <h1>Out of <em>frame.</em></h1>
      <p className="not-found-copy">This page doesn&apos;t exist, or it has moved. You can find everything from the homepage.</p>
      <ArrowButton href="/">Back to the homepage</ArrowButton>
    </main>
  );
}

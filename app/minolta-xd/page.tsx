import type { Metadata, Viewport } from "next";
import MinoltaViewer from "./viewer/index.tsx";

const title = "Minolta XD, taken apart | Ahmet Efe Serdar";
const description = "An interactive 3D Minolta XD. Take it apart piece by piece, or load a film and shoot a photo with it.";
const images = [{ url: "/og.jpg", width: 1200, height: 630, alt: "Ahmet Efe Serdar | Software Engineer, Visual Computing, Photography" }];

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/minolta-xd" },
  openGraph: { title, description, url: "/minolta-xd", siteName: "Ahmet Efe Serdar", type: "website", images },
  twitter: { card: "summary_large_image", title, description, images: ["/og.jpg"] },
};
export const viewport: Viewport = { themeColor: "#cfc6b7" };

export default function MinoltaPage() {
  return <main style={{ height: "100dvh", color: "#171713", background: "#cfc6b7" }}><MinoltaViewer /></main>;
}

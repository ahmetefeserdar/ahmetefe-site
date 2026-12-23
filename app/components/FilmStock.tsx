import Image from "next/image";

const stocks: Record<string, string> = {
  "gold200": "gold-200",
  "portra800": "portra-800",
  "ultramax400": "ultramax-400",
};

export default function FilmStock({ stock }: { stock: string }) {
  const key = stock.toLowerCase().replace(/kodak|professional|[^a-z0-9]/g, "");
  const slug = stocks[key];
  return slug ? <Image src={`/film/${slug}.svg`} width={96} height={120} alt="" unoptimized /> : null;
}

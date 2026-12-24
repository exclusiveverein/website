import type { Metadata } from "next";
import { StadtLandFlussSeite } from "@/components/party/stadt-land-fluss";

export const metadata: Metadata = { title: "Stadt Land Fluss – Exclusive. e.V." };

export default function Seite() {
  return <StadtLandFlussSeite />;
}

import type { Metadata } from "next";
import { GildenlandSeite } from "@/components/party/gildenland";

export const metadata: Metadata = { title: "Gildenland – Exclusive. e.V." };

export default function Seite() {
  return <GildenlandSeite />;
}

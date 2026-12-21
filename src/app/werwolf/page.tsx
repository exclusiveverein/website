import type { Metadata } from "next";
import { WerwolfSeite } from "@/components/werwolf/werwolf-seite";

export const metadata: Metadata = { title: "Werwolf – Exclusive. e.V." };

export default function Seite() {
  return <WerwolfSeite />;
}

import type { Metadata } from "next";
import { MontagsmalerSeite } from "@/components/party/montagsmaler";

export const metadata: Metadata = { title: "Montagsmaler – Exclusive. e.V." };

export default function Seite() {
  return <MontagsmalerSeite />;
}

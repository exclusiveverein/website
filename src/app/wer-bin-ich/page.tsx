import type { Metadata } from "next";
import { WerBinIchSeite } from "@/components/party/wer-bin-ich";

export const metadata: Metadata = { title: "Wer bin ich? – Exclusive. e.V." };

export default function Seite() {
  return <WerBinIchSeite />;
}

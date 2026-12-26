import type { Metadata } from "next";
import { FassdiebSeite } from "@/components/party/fassdieb";

export const metadata: Metadata = { title: "Fassdieb – Exclusive. e.V." };

export default function Seite() {
  return <FassdiebSeite />;
}

import type { Metadata } from "next";
import { GlueckskisteSeite } from "@/components/glueckskiste";

export const metadata: Metadata = { title: "Glückskiste – Exclusive. e.V." };

export default function Seite() {
  return <GlueckskisteSeite />;
}

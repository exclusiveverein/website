import type { Metadata } from "next";
import { TurnierSeite } from "@/components/turnier-seite";

export const metadata: Metadata = { title: "Turnier – Exclusive. e.V." };

export default function Seite() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <TurnierSeite />
    </div>
  );
}

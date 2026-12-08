import type { Metadata } from "next";
import { Datenschutz } from "@/components/datenschutz";

export const metadata: Metadata = { title: "Datenschutz – Exclusive. e.V." };

export default function Seite() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="breit mb-6 text-4xl">Datenschutz</h1>
      <Datenschutz />
    </div>
  );
}

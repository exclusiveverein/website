import type { Metadata } from "next";
import { Turnierseite } from "./turnierseite";

export const metadata: Metadata = { title: "Beerpong – Exclusive. e.V." };
export default function Page() {
  return <Turnierseite />;
}

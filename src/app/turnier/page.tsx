import type { Metadata } from "next";
import { Turnierseite } from "./turnierseite";

export const metadata: Metadata = { title: "Bier-Pong – Exclusive. e.V." };
export default function Page() {
  return <Turnierseite />;
}

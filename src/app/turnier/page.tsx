"use client";
import { useEffect } from "react";

/** Alte Adresse: leitet auf den Beerpong-Bereich der Startseite um (Beamer-Link bleibt erhalten). */
export default function Weiter() {
  useEffect(() => {
    const ziel = location.hash === "#beamer" || location.hash === "#regeln" ? location.hash : "#beerpong";
    location.replace(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/beerpong/${ziel === "#beerpong" ? "" : ziel}`);
  }, []);
  return <p className="py-16 text-center text-muted">Weiter zum Beerpong …</p>;
}

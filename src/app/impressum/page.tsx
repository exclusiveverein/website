"use client";
import { useEffect } from "react";

/** Alte Adresse: das Impressum gibt es nicht mehr, weiter zum Datenschutz. */
export default function Seite() {
  useEffect(() => { location.replace(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/datenschutz/`); }, []);
  return <p className="py-16 text-center text-muted">Weiter zum Datenschutz …</p>;
}

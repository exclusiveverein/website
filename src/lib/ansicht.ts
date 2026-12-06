"use client";
import { useEffect, useState } from "react";

const SCHLUESSEL = "ansicht-als-mitglied";
const EREIGNIS = "ansicht-geaendert";

const lesen = () => { try { return sessionStorage.getItem(SCHLUESSEL) === "1"; } catch { return false; } };

/** Admins können die Seite so ansehen, wie ein normales Mitglied sie sieht. Gilt nur in diesem Tab, die Rechte in der Datenbank bleiben unverändert. */
export function setzeAnsichtAlsMitglied(an: boolean) {
  try { if (an) sessionStorage.setItem(SCHLUESSEL, "1"); else sessionStorage.removeItem(SCHLUESSEL); } catch { /* egal */ }
  window.dispatchEvent(new Event(EREIGNIS));
}

export function useAnsichtAlsMitglied() {
  const [an, setAn] = useState(false);
  useEffect(() => {
    const neu = () => setAn(lesen());
    const t = setTimeout(neu, 0);
    window.addEventListener(EREIGNIS, neu);
    return () => { clearTimeout(t); window.removeEventListener(EREIGNIS, neu); };
  }, []);
  return an;
}

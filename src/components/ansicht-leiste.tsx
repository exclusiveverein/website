"use client";
import { setzeAnsichtAlsMitglied, useAnsichtAlsMitglied } from "@/lib/ansicht";

/** Hinweis unter der Kopfleiste, solange ein Admin die Seite als Mitglied ansieht. */
export function AnsichtLeiste() {
  const an = useAnsichtAlsMitglied();
  if (!an) return null;
  return (
    <div className="bg-white px-4 py-1.5 text-center text-sm text-black">
      Du siehst die Seite als Mitglied.{" "}
      <button type="button" className="font-semibold text-primary underline underline-offset-4" onClick={() => setzeAnsichtAlsMitglied(false)}>Zurück zur Vorstandsansicht</button>
    </div>
  );
}

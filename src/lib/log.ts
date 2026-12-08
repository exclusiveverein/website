import { db } from "./supabase";

/** Dateiänderungen (Storage) ins Log schreiben. Datenbank-Änderungen protokollieren Trigger selbst. */
export function logEintragen(bereich: "Fotos" | "Galerie" | "Gruppenbilder" | "Sticker", text: string) {
  void db.rpc("log_eintragen", { bereich, text });
}

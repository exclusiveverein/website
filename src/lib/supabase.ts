import { createClient } from "@supabase/supabase-js";
import type { Database, Tables } from "./database.types";

// Oeffentlicher Schluessel; Schreibrechte laufen ausschliesslich ueber RPC mit PIN
export const db = createClient<Database>("https://qiugzcfikbcsoqjrkhmi.supabase.co", "sb_publishable_1nvJDMgHqg3sQme7fNVwQw_fFNXRKDT");
export type { Json } from "./database.types";
export type Turnier = Tables<"turniere">;
export type Team = Tables<"teams">;
export type Spiel = Tables<"spiele">;
export type Antwort = { ok: boolean; fehler?: string; id?: string; text?: string; leitung?: boolean; schluessel?: string; liste?: { datei: string; titel: string }[] };

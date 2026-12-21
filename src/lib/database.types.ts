// Aus dem Supabase-Schema generiert (gekuerzt auf das public-Schema). Bei Schemaaenderungen neu erzeugen.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
type Table<Row, Req extends keyof Row> = { Row: Row; Insert: Pick<Row, Req> & Partial<Row>; Update: Partial<Row>; Relationships: [] };
export type Database = {
  public: {
    Tables: {
      turniere: Table<{ created_at: string; datum: string; id: string; name: string; status: string; tische: number; weiter: number | null; spiel: "beerpong" | "flunkyball"; gt: string | null }, "name">;
      teams: Table<{ gruppe: number | null; id: string; los: number; name: string; spieler1: string; spieler2: string; turnier_id: string }, "name" | "spieler1" | "spieler2" | "turnier_id">;
      topf_entwurf: Table<{ gt: string; spiel: "beerpong" | "flunkyball"; topf1: string[]; topf2: string[]; getrennt: string[]; geaendert: string }, "gt" | "spiel">;
      verlauf: Table<{ id: number; zeit: string; turnier_id: string; text: string; art: "auslosung" | "ergebnis" | "name" | "status" | null; spiel_id: string | null; team_id: string | null; vorher: Json | null }, "turnier_id" | "text">;
      sieger: Table<{ id: string; wettbewerb: string; datum: string; treffen: string; sieger: string; modus: "gruppe" | "solo" | null; created_at: string }, "wettbewerb" | "datum" | "sieger">;
      spiele: Table<{ becher_a: number | null; becher_b: number | null; gruppe: number | null; id: string; phase: string; position: number; reihenfolge: number; runde: number; straf_a: number | null; straf_b: number | null; fertig_um: string | null; team_a: string | null; team_b: string | null; tisch: number | null; turnier_id: string }, "phase" | "position" | "reihenfolge" | "runde" | "turnier_id">;
    };
    Views: { [_ in never]: never };
    Functions: {
      fotos_uebersicht: { Args: { pfade: string[] }; Returns: Json };
      foto_details: { Args: { pfad: string }; Returns: Json };
      foto_aktion: { Args: { was: string; d: Json }; Returns: Json };
      chat_laden: { Args: { vor?: number }; Returns: Json };
      chat_senden: { Args: { text: string }; Returns: Json };
      chat_loeschen: { Args: { id: number }; Returns: Json };
      mitglied_titel: { Args: { ziel: string; titel: string }; Returns: Json };
      mitglied_namen: { Args: { ziel: string; name: string; voller_name: string }; Returns: Json };
      log_laden: { Args: { vor?: number; bereich?: string; suche?: string }; Returns: Json };
      log_eintragen: { Args: { bereich: string; text: string }; Returns: Json };
      werwolf_raum_anlegen: { Args: { raum: string }; Returns: Json };
      werwolf_sync: { Args: { raum: string; stand: Json; abstimmung?: string; spieler: Json }; Returns: Json };
      werwolf_teilnehmer: { Args: { raum: string }; Returns: Json };
      werwolf_entfernen: { Args: { raum: string; uid: string }; Returns: Json };
      werwolf_beitreten: { Args: { raum: string }; Returns: Json };
      werwolf_austreten: { Args: { raum: string }; Returns: Json };
      werwolf_mein: { Args: { raum: string }; Returns: Json };
      werwolf_stimmen: { Args: { raum: string; ziel?: number }; Returns: Json };
      sprueche_laden: { Args: Record<string, never>; Returns: Json };
      spruch_aktion: { Args: { was: string; d: Json }; Returns: Json };
      verlauf_aktion: { Args: { was: string; d: Json }; Returns: Json };
      wartende_anzahl: { Args: Record<string, never>; Returns: number };
      topf_entwurf_speichern: { Args: { gt: string; spiel: string; topf1: string[]; topf2: string[]; getrennt?: string[] }; Returns: Json };
      anwesenheit_laden: { Args: { gt: string }; Returns: Json };
      anwesenheit_aktion: { Args: { was: string; d: Json }; Returns: Json };
      inhalte_laden: { Args: Record<string, never>; Returns: Json };
      inhalt_speichern: { Args: { schluessel: string; daten: Json }; Returns: Json };
      sieger_setzen: { Args: { d: Json }; Returns: Json };
      turnier_loeschen: { Args: { id: string }; Returns: Json };
      aktion: { Args: { d?: Json; pin: string; was: string }; Returns: Json };
      mein_konto: { Args: Record<string, never>; Returns: Json };
      mitglieder_inhalt: { Args: Record<string, never>; Returns: Json };
      praesentation: { Args: Record<string, never>; Returns: Json };
      mitglieder_text_speichern: { Args: { neu: string }; Returns: Json };
      mitglieder_liste: { Args: Record<string, never>; Returns: Json };
      mitglied_setzen: { Args: { ziel: string; status?: string; rolle?: string }; Returns: Json };
      admin_mit_pin: { Args: { pin: string }; Returns: Json };
      offen: { Args: { d: Json; was: string }; Returns: Json };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];

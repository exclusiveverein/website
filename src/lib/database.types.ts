// Aus dem Supabase-Schema generiert (gekuerzt auf das public-Schema). Bei Schemaaenderungen neu erzeugen.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
type Table<Row, Req extends keyof Row> = { Row: Row; Insert: Pick<Row, Req> & Partial<Row>; Update: Partial<Row>; Relationships: [] };
export type Database = {
  public: {
    Tables: {
      turniere: Table<{ created_at: string; datum: string; id: string; name: string; status: string; tische: number }, "name">;
      teams: Table<{ gruppe: number | null; id: string; los: number; name: string; spieler1: string; spieler2: string; turnier_id: string }, "name" | "spieler1" | "spieler2" | "turnier_id">;
      spiele: Table<{ becher_a: number | null; becher_b: number | null; gruppe: number | null; id: string; phase: string; position: number; reihenfolge: number; runde: number; team_a: string | null; team_b: string | null; tisch: number | null; turnier_id: string }, "phase" | "position" | "reihenfolge" | "runde" | "turnier_id">;
    };
    Views: { [_ in never]: never };
    Functions: {
      aktion: { Args: { d?: Json; pin: string; was: string }; Returns: Json };
      dokumente: { Args: { code: string }; Returns: Json };
      offen: { Args: { d: Json; was: string }; Returns: Json };
      intern: { Args: { code: string; neu?: string }; Returns: Json };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];

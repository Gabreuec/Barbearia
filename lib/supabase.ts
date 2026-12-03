import { createClient } from "@supabase/supabase-js";
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
export type Slot = { id: string; day: string; time: string; state: "free" | "taken" | "blocked" };
export type Agenda = { day: string; open: boolean };
export const hhmm = (t: string) => t.slice(0, 5);
export const fmtDay = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
export const waLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

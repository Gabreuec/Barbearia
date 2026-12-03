"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { z } from "zod";
import Brand from "@/components/Brand";
import { supabase, Slot, hhmm, fmtDay, waLink } from "@/lib/supabase";

const nameSchema = z.string().trim().min(2, "Digite seu nome").max(60);

export default function DayPage() {
  const { day } = useParams<{ day: string }>();
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [open, setOpen] = useState(true);
  const [sel, setSel] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [s, a] = await Promise.all([
      supabase.from("slots").select("*").eq("day", day).order("time"),
      supabase.from("agendas").select("open").eq("day", day).maybeSingle(),
    ]);
    setSlots(s.data ?? []); setOpen(a.data?.open ?? false);
  }, [day]);

  useEffect(() => {
    load();
    const ch = supabase.channel("day-" + day)
      .on("postgres_changes", { event: "*", schema: "public", table: "slots", filter: `day=eq.${day}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "agendas" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [day, load]);

  const free = slots?.filter((s) => s.state === "free").length ?? 0;
  const taken = slots?.filter((s) => s.state === "taken").length ?? 0;
  useEffect(() => { if (sel && slots?.find((s) => s.id === sel)?.state !== "free") setSel(null); }, [slots, sel]);

  async function confirm() {
    const p = nameSchema.safeParse(name);
    if (!p.success) return setMsg(p.error.issues[0].message);
    setBusy(true); setMsg("");
    const { data, error } = await supabase.rpc("book_slot", { p_slot: sel, p_name: p.data });
    setBusy(false);
    if (error) return setMsg(error.message);
    if (!data) { setMsg("Esse horário acabou de ser reservado. Escolha outro."); setSel(null); return load(); }
    setDone(hhmm(slots!.find((s) => s.id === sel)!.time));
  }

  if (done) return (<>
    <Brand />
    <div className="pop rounded-2xl border border-gold p-8 text-center">
      <p className="font-display text-3xl font-extrabold text-gold">Horário confirmado</p>
      <p className="mt-3 text-xl capitalize">{fmtDay(day)} às {done}</p>
      <p className="mt-1 text-[#b9b1a2]">Até lá, {name.trim()}.</p>
    </div></>);

  const url = typeof window !== "undefined" ? window.location.href : "";
  return (<>
    <Brand sub={fmtDay(day)} />
    {slots === null ? <p className="text-[#b9b1a2]">Carregando…</p> : !open ? (
      <p className="rounded-xl border border-edge p-5">Esta agenda está encerrada.</p>
    ) : slots.length === 0 ? <p>Nenhum horário cadastrado para este dia.</p> : (<>
      <p className="mb-4 text-[#b9b1a2]">{free} disponíveis · {taken} ocupados</p>
      {free === 0 && <p className="mb-4 rounded-xl border border-wine p-4">Todos os horários deste dia foram preenchidos.</p>}
      <div className="grid grid-cols-3 gap-3">
        {slots.map((s) => {
          const isFree = s.state === "free", on = sel === s.id;
          return (<button key={s.id} disabled={!isFree} onClick={() => { setSel(s.id); setMsg(""); }}
            className={`btn border ${on ? "border-gold bg-gold text-ink pop" : isFree ? "border-ok/60 text-ok hover:bg-ok/10" : "border-edge text-[#6b655a] line-through"}`}>
            {hhmm(s.time)}
          </button>);
        })}
      </div>
      {sel && (<div className="pop mt-6 grid gap-3">
        <input className="input" placeholder="Seu nome" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <button className="btn-gold" disabled={busy} onClick={confirm}>{busy ? "Reservando…" : "Confirmar horário"}</button>
      </div>)}
      {msg && <p className="mt-3 text-[#e07a7a]" role="alert">{msg}</p>}
    </>)}
    <a className="btn-ghost mt-8 block text-center" target="_blank"
      href={waLink(`Horários para ${fmtDay(day)}: ${url}`)}>Compartilhar no WhatsApp</a>
  </>);
}

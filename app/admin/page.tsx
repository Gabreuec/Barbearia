"use client";
import { useCallback, useEffect, useState } from "react";
import Brand from "@/components/Brand";
import { supabase, Slot, Agenda, hhmm, fmtDay, waLink } from "@/lib/supabase";

type Booking = { slot_id: string; client_name: string };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export default function Admin() {
  const [logged, setLogged] = useState<boolean | null>(null);
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [err, setErr] = useState("");
  const [days, setDays] = useState<Agenda[]>([]);
  const [day, setDay] = useState(new Date().toISOString().slice(0, 10));
  const [times, setTimes] = useState("08:00 09:00 10:00 11:00 12:00 13:00 15:00 16:00 17:00 18:00");
  const [cur, setCur] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [newTime, setNewTime] = useState("");

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setLogged(!!data.session)); }, []);

  const loadDays = useCallback(async () => {
    const { data } = await supabase.from("agendas").select("*").order("day", { ascending: false }).limit(30);
    setDays(data ?? []);
  }, []);
  const loadDay = useCallback(async (d: string) => {
    const { data: s } = await supabase.from("slots").select("*").eq("day", d).order("time");
    const { data: b } = await supabase.from("bookings").select("*").in("slot_id", (s ?? []).map((x) => x.id));
    setSlots(s ?? []);
    setNames(Object.fromEntries((b as Booking[] ?? []).map((x) => [x.slot_id, x.client_name])));
  }, []);
  useEffect(() => { if (logged) loadDays(); }, [logged, loadDays]);
  useEffect(() => {
    if (!cur) return;
    loadDay(cur);
    const ch = supabase.channel("adm").on("postgres_changes", { event: "*", schema: "public", table: "slots" }, () => loadDay(cur)).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [cur, loadDay]);

  async function login() {
    const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
    if (error) setErr("E-mail ou senha incorretos."); else setLogged(true);
  }
  async function createAgenda() {
    const list = Array.from(new Set(times.split(/[\s,;]+/).filter(Boolean)));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !list.length || !list.every((t) => TIME.test(t))) return setErr("Use horários como 08:00, separados por espaço.");
    setErr("");
    await supabase.from("agendas").upsert({ day });
    await supabase.from("slots").upsert(list.map((t) => ({ day, time: t })), { onConflict: "day,time", ignoreDuplicates: true });
    await loadDays(); setCur(day);
  }
  const act = async (p: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await p; if (error) alert(error.message); else { loadDay(cur!); loadDays(); }
  };
  const toggleOpen = (a: Agenda) => act(supabase.from("agendas").update({ open: !a.open }).eq("day", a.day).then((r) => r));
  const addTime = () => TIME.test(newTime)
    ? (act(supabase.from("slots").insert({ day: cur, time: newTime }).then((r) => r)), setNewTime(""))
    : alert("Formato HH:MM");
  const rename = (s: Slot) => { const n = prompt("Novo nome", names[s.id]); if (n && n.trim().length >= 2) act(supabase.from("bookings").update({ client_name: n.trim().slice(0, 60) }).eq("slot_id", s.id).then((r) => r)); };
  const move = (s: Slot) => {
    const free = slots.filter((x) => x.state === "free").map((x) => hhmm(x.time)).join(", ");
    const t = prompt(`Transferir para qual horário? Livres: ${free}`); const to = slots.find((x) => hhmm(x.time) === t?.trim() && x.state === "free");
    if (to) act(supabase.rpc("move_booking", { p_from: s.id, p_to: to.id }).then((r) => r));
  };

  if (logged === null) return null;
  if (!logged) return (<><Brand sub="Painel do barbeiro" />
    <div className="grid gap-3">
      <input className="input" type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="input" type="password" placeholder="Senha" value={pw} onChange={(e) => setPw(e.target.value)} />
      <button className="btn-gold" onClick={login}>Entrar</button>
      {err && <p className="text-[#e07a7a]">{err}</p>}
    </div></>);

  const link = typeof window !== "undefined" ? `${window.location.origin}/d/${cur}` : "";
  const curAgenda = days.find((d) => d.day === cur);
  return (<><Brand sub="Painel do barbeiro" />
    <section className="mb-8 grid gap-3">
      <input className="input" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
      <textarea className="input" rows={2} value={times} onChange={(e) => setTimes(e.target.value)} aria-label="Horários" />
      <button className="btn-gold" onClick={createAgenda}>Criar agenda</button>
      {err && <p className="text-[#e07a7a]">{err}</p>}
    </section>
    <div className="mb-6 flex flex-wrap gap-2">
      {days.map((d) => (<button key={d.day} onClick={() => setCur(d.day)}
        className={`rounded-lg border px-3 py-2 text-sm ${cur === d.day ? "border-gold text-gold" : "border-edge"}`}>{d.day.slice(8)}/{d.day.slice(5, 7)}{d.open ? "" : " ✕"}</button>))}
    </div>
    {cur && curAgenda && (<section>
      <h2 className="font-display text-2xl capitalize">{fmtDay(cur)}</h2>
      <div className="my-4 flex flex-wrap gap-2">
        <button className="btn-ghost" onClick={() => navigator.clipboard.writeText(link)}>Copiar link</button>
        <a className="btn-ghost" target="_blank" href={waLink(`HORÁRIOS PARA ${fmtDay(cur).toUpperCase()} 🚨 ${link}`)}>WhatsApp</a>
        <button className="btn-ghost" onClick={() => toggleOpen(curAgenda)}>{curAgenda.open ? "Encerrar agenda" : "Reabrir agenda"}</button>
      </div>
      <ul className="grid gap-2">
        {slots.map((s) => (<li key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-edge p-3">
          <b className="w-14 text-gold">{hhmm(s.time)}</b>
          <span className="flex-1">{s.state === "taken" ? names[s.id] : s.state === "blocked" ? "Bloqueado" : "Livre"}</span>
          {s.state === "taken" && <>
            <button className="text-sm underline" onClick={() => rename(s)}>Renomear</button>
            <button className="text-sm underline" onClick={() => move(s)}>Transferir</button>
            <button className="text-sm underline" onClick={() => act(supabase.rpc("cancel_booking", { p_slot: s.id }).then((r) => r))}>Cancelar</button></>}
          {s.state !== "taken" && <>
            <button className="text-sm underline" onClick={() => act(supabase.from("slots").update({ state: s.state === "free" ? "blocked" : "free" }).eq("id", s.id).then((r) => r))}>{s.state === "free" ? "Bloquear" : "Liberar"}</button>
            <button className="text-sm underline" onClick={() => act(supabase.from("slots").delete().eq("id", s.id).then((r) => r))}>Remover</button></>}
        </li>))}
      </ul>
      <div className="mt-4 flex gap-2"><input className="input" placeholder="14:00" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
        <button className="btn-gold" onClick={addTime}>Adicionar</button></div>
    </section>)}
    <button className="btn-ghost mt-10" onClick={async () => { await supabase.auth.signOut(); setLogged(false); }}>Sair</button>
  </>);
}

"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Brand from "@/components/Brand";
import { supabase, fmtDay, Agenda } from "@/lib/supabase";

export default function Home() {
  const [days, setDays] = useState<Agenda[] | null>(null);
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    supabase.from("agendas").select("*").gte("day", today).eq("open", true).order("day")
      .then(({ data }) => setDays(data ?? []));
  }, []);
  return (<>
    <Brand sub="Escolha o dia do atendimento" />
    {days === null && <p className="text-[#b9b1a2]">Carregando…</p>}
    {days?.length === 0 && <p className="text-[#b9b1a2]">Nenhuma agenda aberta agora. Fique de olho no grupo.</p>}
    <div className="grid gap-3">
      {days?.map((d) => (
        <Link key={d.day} href={`/d/${d.day}`} className="btn-ghost capitalize">{fmtDay(d.day)}</Link>
      ))}
    </div>
  </>);
}

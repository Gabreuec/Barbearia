export default function Brand({ sub }: { sub?: string }) {
  return (<header className="mb-8 border-b border-edge pb-6">
    <h1 className="font-display text-4xl font-extrabold text-gold">Barbearia</h1>
    {sub && <p className="mt-1 text-lg capitalize text-[#b9b1a2]">{sub}</p>}
  </header>);
}

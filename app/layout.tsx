import "./globals.css";
export const metadata = { title: "Barbearia — Agende seu horário", description: "Escolha o dia e reserve seu horário." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR"><head>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600;800&family=Manrope:wght@400;600;800&display=swap" />
    </head><body className="min-h-screen"><main className="mx-auto max-w-xl px-5 py-8">{children}</main></body></html>
  );
}

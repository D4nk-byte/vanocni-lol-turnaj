import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vánoční LoL Turnaj | Winterblessed Rift",
  description:
    "Oficiální portál Vánočního turnaje v League of Legends – přihlášené týmy, soupisky, pavouk a výsledky.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="cs">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased selection:bg-amber-500/30 selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}

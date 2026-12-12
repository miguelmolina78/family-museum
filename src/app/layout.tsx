import type { Metadata, Viewport } from "next";
import { Lora, Atkinson_Hyperlegible } from "next/font/google";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import "./globals.css";

const lora = Lora({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-lora",
  display: "swap",
});

const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-atkinson",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Family Museum — Eternizando Memórias",
  description:
    "Conhecer o passado para vivenciar o futuro. Guarde fotos, vídeos e histórias em áudio das lembranças da família.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Family Museum",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#9A5B2C",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${lora.variable} ${atkinson.variable}`}>
      <body className="antialiased bg-background text-on-surface selection:bg-primary/20">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}

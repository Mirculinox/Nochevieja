import type { Metadata, Viewport } from "next";
import { Cinzel, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({
  subsets: ["latin"],
  variable: "--font-cinzel",
  weight: ["500", "600", "700"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "El Crimen de las Campanadas en Cómpeta",
  description:
    "Expediente interactivo de misterio para Nochevieja en Cómpeta. Descubre al asesino antes de que sea tarde.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0c0d12",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${cinzel.variable} ${inter.variable} ${mono.variable} dark`}
    >
      <body className="min-h-screen bg-[#0c0d12] text-[#f3ead8] font-sans antialiased selection:bg-[#8b1e2d] selection:text-[#f3ead8]">
        {children}
      </body>
    </html>
  );
}

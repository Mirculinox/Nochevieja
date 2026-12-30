import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const serif = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-serif",
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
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
  title: "El Crimen de las Campanadas · Cómpeta",
  description:
    "Expediente privado del crimen en el Cortijo La Viña de las Estrellas, Nochevieja en Cómpeta.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#100f0d",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${serif.variable} ${inter.variable} ${mono.variable} dark`}
    >
      <body className="min-h-screen bg-[#100f0d] text-[#efe6d5] font-sans antialiased selection:bg-[#7c1d26] selection:text-[#efe6d5]">
        {children}
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Plus_Jakarta_Sans, Red_Hat_Mono } from "next/font/google";
import { PollarGate } from "@/components/pollar";
import "./globals.css";

const instrument = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

const mono = Red_Hat_Mono({
  subsets: ["latin"],
  variable: "--font-red-hat",
});

export const metadata: Metadata = {
  title: "Oso",
  description: "Expediente para cerrar un trato con la seña retenida.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4f1ea",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className={`${instrument.variable} ${jakarta.variable} ${mono.variable} antialiased`}>
        <PollarGate>{children}</PollarGate>
      </body>
    </html>
  );
}

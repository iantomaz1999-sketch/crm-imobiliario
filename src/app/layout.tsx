import type { Metadata, Viewport } from "next";
import { Geist, Montserrat } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { OfflineBanner, ServiceWorkerRegister } from "@/components/pwa";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const display = Montserrat({
  weight: ["500", "600", "700"],
  variable: "--font-display-family",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CRM Imobiliário",
  description: "Funis de atendimento, leads e imóveis",
  applicationName: "CRM",
  appleWebApp: {
    capable: true,
    title: "CRM",
    statusBarStyle: "black",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b0a09",
  // Ocupa a tela toda no celular (os cantos são tratados com env(safe-area-inset-*)).
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        {children}
        <OfflineBanner />
        <ServiceWorkerRegister />
        <Analytics />
      </body>
    </html>
  );
}

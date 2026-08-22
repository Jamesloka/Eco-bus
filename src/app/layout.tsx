import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { SiteHeader } from "@/components/site-header";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ECO Bus — Book, ride, track",
  description:
    "ECO Bus Company: secure online bus ticketing, seat reservation and real-time bus tracking.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} min-h-screen font-sans antialiased`}>
        <SiteHeader />
        <main className="mx-auto w-full max-w-6xl px-4 py-8">{children}</main>
        <footer className="mx-auto w-full max-w-6xl px-4 pb-10 pt-6 text-sm text-slate-500">
          ECO Bus Company · Travel light, travel green.
        </footer>
      </body>
    </html>
  );
}

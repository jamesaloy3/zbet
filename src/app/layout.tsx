import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "StreetPricer — Guess the price, price the block",
  description:
    "A game for Zillow scrollers. Guess home prices from Street View and public records, climb the leaderboard, and help build a human pricing consensus.",
};

const NAV = [
  { href: "/play", label: "Play" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/profile", label: "Profile" },
  { href: "/admin", label: "Admin" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen">
        <header className="sticky top-0 z-40 border-b border-ink-200/70 bg-white/80 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-extrabold tracking-tight">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white">$</span>
              <span className="text-lg">Street<span className="text-brand-600">Pricer</span></span>
            </Link>
            <nav className="flex items-center gap-1">
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-ink-600 hover:bg-ink-100 hover:text-ink-900"
                >
                  {n.label}
                </Link>
              ))}
              <Link href="/play" className="btn-primary ml-2 hidden sm:inline-flex">
                Start playing
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <footer className="border-t border-ink-200/70 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-6 text-sm text-ink-500">
            <p className="font-semibold text-ink-700">StreetPricer</p>
            <p className="mt-1 max-w-3xl">
              A human pricing-consensus experiment built on public records and Google Street View.
              Estimates here are crowd predictions and pricing signals — not appraisals, broker price
              opinions, or MLS valuations.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}

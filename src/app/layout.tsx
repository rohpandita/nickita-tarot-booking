import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Book an appointment",
  description: "Pick a date and time and book online.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <div className="flex-1">{children}</div>
        <footer className="border-t border-stone-200 py-6 text-sm text-stone-500">
          <nav className="mx-auto flex max-w-4xl flex-wrap justify-center gap-x-6 gap-y-2 px-4">
            <Link href="/" className="hover:text-stone-900">Book</Link>
            <Link href="/contact" className="hover:text-stone-900">Contact us</Link>
            <Link href="/terms" className="hover:text-stone-900">Terms &amp; Conditions</Link>
            <Link href="/refund-policy" className="hover:text-stone-900">Cancellation &amp; Refund Policy</Link>
            <Link href="/privacy" className="hover:text-stone-900">Privacy Policy</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}

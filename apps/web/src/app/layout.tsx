import type { Metadata } from "next";
import { Bricolage_Grotesque, Instrument_Serif, Manrope } from "next/font/google";
import "./globals.css";

// Yazı tipleri: gövde Manrope, başlıklar Bricolage Grotesque, vurgulu (italik) sözcükler Instrument Serif.
// latin-ext: Türkçe karakterler (ğ, ş, ı, İ...) için gerekli.
const fontSans = Manrope({ subsets: ["latin", "latin-ext"], variable: "--font-sans", display: "swap" });
const fontDisplay = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"], // optik boyut: büyük başlıklar daha ince ve zarif çizilir
  variable: "--font-display",
  display: "swap",
});
const fontSerif = Instrument_Serif({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});
import { Providers } from "./providers";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  metadataBase: new URL("https://dietisy.com"),
  title: { default: "Dietisy", template: "%s | Dietisy" },
  description: "Diyetisyen-danışan ilişkisini ve beslenme takibini dijitalleştiren platform.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${fontSans.variable} ${fontDisplay.variable} ${fontSerif.variable}`}>
      <body className="relative flex min-h-screen flex-col overflow-x-clip font-sans antialiased">
        {/* Tüm sayfaların üstüne yayılan ince yeşil zemin: sayfalar boş/düz görünmesin */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[460px] print:hidden bg-[radial-gradient(60%_100%_at_50%_0%,hsl(var(--primary)/0.10),transparent)]"
        />
        <Providers>
          <Navbar />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 print:max-w-none print:p-0">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}

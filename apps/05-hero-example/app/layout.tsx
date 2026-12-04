import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import { HeroIntroSeen } from "@/components/chrome/hero-intro-seen";
import { SmoothScrollProvider } from "@/components/chrome/smooth-scroll-provider";
import { INTRO_SEEN_SCRIPT } from "@/lib/hero-intro";
import "./globals.css";
import { TweakitDev } from "./_tweakit";

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-roboto",
  display: "swap",
});

export const metadata: Metadata = {
  title: "05 · Hero example",
  description: "The Stenrösets homepage hero, lifted into the dojo.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sv" className={`${roboto.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_SEEN_SCRIPT }} />
        <link rel="preconnect" href="https://use.typekit.net" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://p.typekit.net" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://use.typekit.net/coh8dlf.css" />
      </head>
      <body className="flex min-h-full flex-col bg-surface font-body text-[length:var(--text-body)] leading-[var(--leading-body)] font-medium tracking-[var(--tracking-body)] text-text-dark">
        <TweakitDev>
          <SmoothScrollProvider>
            <HeroIntroSeen />
            {/* Stand-in for the site header row: the hero is sized to one screen less --header-h. */}
            <div aria-hidden className="h-[var(--header-h)] shrink-0" />
            {children}
          </SmoothScrollProvider>
        </TweakitDev>
      </body>
    </html>
  );
}

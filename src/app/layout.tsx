import type { Metadata } from "next";
import Script from "next/script";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { AnalyticsBootstrap } from "@/components/analytics/AnalyticsBootstrap";
import { TransitionRoot } from "@/components/transitions/TransitionRoot";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["SOFT", "WONK", "opsz"],
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.halo-speak.com"),
  title: "Halo: Build confidence for real life",
  description:
    "Halo is a free, psychology-informed voice practice app that helps teenagers build confidence, explore their thoughts and emotions, and navigate real-life social situations.",
  openGraph: {
    title: "Halo: Build confidence for real life",
    description:
      "Practice difficult conversations, explore your thoughts and emotions, and become more comfortable expressing yourself.",
    images: [
      {
        url: "/og.png",
        width: 1280,
        height: 720,
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Halo: Build confidence for real life",
    description:
      "Practice difficult conversations, explore your thoughts and emotions, and become more comfortable expressing yourself.",
    images: ["/og.png"],
  },
};

const themeInitScript = `
(function () {
  try {
    var stored = localStorage.getItem("halo-theme");
    var dark = stored === "dark";
    if (!stored) dark = false;
    if (dark) document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${jakarta.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col font-sans">
        <Script
          id="halo-theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
        />
        <AnalyticsBootstrap />
        <TransitionRoot>{children}</TransitionRoot>
      </body>
    </html>
  );
}

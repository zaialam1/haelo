import type { Metadata } from "next";
import { headers } from "next/headers";
import Script from "next/script";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { AnalyticsBootstrap } from "@/components/analytics/AnalyticsBootstrap";
import { VisitCounter } from "@/components/analytics/VisitCounter";
import { FirstStardustToast } from "@/components/gamification/FirstStardustToast";
import { TransitionRoot } from "@/components/transitions/TransitionRoot";
import "./globals.css";
import "./celestial.css";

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
  title: "Halo | Build Confidence for Real Life",
  description:
    "Halo is a free, AI-powered platform helping teens and young adults build confidence, develop self-expression, and support emotional well-being through psychology-informed practice.",
  openGraph: {
    title: "Halo | Build Confidence for Real Life",
    description:
      "Halo is a free, AI-powered platform helping teens and young adults build confidence, develop self-expression, and support emotional well-being through psychology-informed practice.",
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
    title: "Halo | Build Confidence for Real Life",
    description:
      "Halo is a free, AI-powered platform helping teens and young adults build confidence, develop self-expression, and support emotional well-being through psychology-informed practice.",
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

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
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
        />
        <AnalyticsBootstrap />
        <VisitCounter />
        <TransitionRoot>{children}</TransitionRoot>
        <FirstStardustToast />
      </body>
    </html>
  );
}

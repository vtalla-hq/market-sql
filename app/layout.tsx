import localFont from "next/font/local";
import "./globals.css";

// Both fonts are SIL OFL 1.1, self-hosted from the fontsource packages.
const sans = localFont({ src: "../node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2", variable: "--font-sans", weight: "400 900", display: "swap" });
const mono = localFont({ src: "../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2", variable: "--font-mono", weight: "100 800", display: "swap", preload: false });

export const metadata = {
  title: "market-sql: stock questions in, checked SQL out",
  description: "Ask stock market questions in plain English: an LLM writes Postgres SQL, guardrails check it, and it runs read-only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";

import { QueryProvider } from "@/components/providers/query-provider";
import SentryInit from "@/lib/sentry";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Converse",
  description: "Realtime voice agent playground",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <Script
          defer
          src="https://cloud.umami.is/script.js"
          data-website-id="d711e389-83dc-4f4f-ad88-f4de4a0d2249"
          strategy="afterInteractive"
        />
      </head>
      <body className="min-h-full flex flex-col">
        <SentryInit>
          <QueryProvider>{children}</QueryProvider>
        </SentryInit>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import "./globals.css";

const body = Onest({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Five",
  description: "Keep track of your five daily prayers and the ones you missed.",
  appleWebApp: {
    capable: true,
    title: "Five",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f0e8" },
    { media: "(prefers-color-scheme: dark)", color: "#11100e" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}

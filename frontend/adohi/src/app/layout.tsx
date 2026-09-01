import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Providers } from "@/context/Providers";
import "@/styles/tokens.css";
import "@/styles/adohi.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Adohi — Useful alone. Better together.",
  description: "Adohi frontend foundation — personal utility that grows into sharing, discovery, commerce and professional work.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/192x192.png", sizes: "192x192", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "Adohi",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#4b275f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="light">
      <body className={inter.className}>
        <a className="skip-link" href="#main">Skip to content</a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shared with you · Adohi",
  description: "Someone shared something with you on Adohi.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

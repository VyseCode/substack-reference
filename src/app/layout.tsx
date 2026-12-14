import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stackpost — Independent newsletters",
  description: "A fictional Substack-inspired reference clone. Read and publish independent newsletters with free and paid tiers.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

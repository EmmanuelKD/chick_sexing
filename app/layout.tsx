import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "Shape categories study", robots: { index: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

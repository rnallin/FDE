import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Forward",
  description: "AI Forward Deployed Engineer as a service",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

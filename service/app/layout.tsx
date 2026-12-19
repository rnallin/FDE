import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Forward", template: "%s | Forward" },
  description:
    "Agentes FDE que auditam a operação da empresa, custeiam os gargalos em reais e executam a solução com aprovação humana.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}

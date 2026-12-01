import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Meus pets · Cuidados e adoção",
  description: "Uma versão para celular: descubra a adoção responsável e cuide dos seus pets.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Meus pets", statusBarStyle: "default" },
  icons: { icon: "/favicon.svg", apple: "/icon-192.png" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f15a24" };
export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}

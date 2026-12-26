import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fredoka";
import "@fontsource-variable/nunito-sans";
import "glisse/styles.css";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { SyncProvider } from "@/contexts/SyncContext";
import { Analytics } from "@vercel/analytics/next";
import { Toaster } from "sonner";
import PwaRegistrar from "@/components/PwaRegistrar";

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F3F7F5" }, { media: "(prefers-color-scheme: dark)", color: "#101B19" }],
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "IFNMG Assistente — Espaço de Estudos",
  description: "Organize seus estudos, acompanhe atividades e encontre apoio acadêmico em um só lugar.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.svg",
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "IFNMG Assistente",
    statusBarStyle: "black-translucent",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="relative z-10 min-h-dvh">
          <AuthProvider>
            <SyncProvider>
              {children}
            </SyncProvider>
          </AuthProvider>
        </div>

        <Toaster theme="system" position="top-right" closeButton
          toastOptions={{ style: { background: "var(--folha)", color: "var(--tinta)", borderColor: "var(--linha)" } }} />
        <PwaRegistrar />
        <Analytics />
      </body>
    </html>
  );
}

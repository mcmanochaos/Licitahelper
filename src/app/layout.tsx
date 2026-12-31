import type { Metadata } from "next";
import { and, eq, sql } from "drizzle-orm";
import { Inter } from "next/font/google";
import { AppShell } from "@/components/layout/app-shell";
import { db } from "@/db";
import { notificacoes } from "@/db/schema";
import { countBoletimNaoLidos } from "@/lib/boletins/queries";
import { countChatNaoLidas } from "@/lib/chat/queries";
import { countDocumentosAlertaMenu } from "@/lib/documentos/queries";
import { getOrganizationId } from "@/lib/tenant";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "LicitaHelper — Boletins, Triagem IA e Chat do Pregoeiro",
  description:
    "Painel enxuto para acompanhar boletins 3x ao dia, licitações favoritas, resumo e perguntas ao edital com IA e chat do pregoeiro.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const orgId = getOrganizationId();

  let boletimUnreadCount = 0;
  let chatUnreadCount = 0;
  let docAlertCount = 0;
  let unreadNotificationsCount = 0;

  try {
    boletimUnreadCount = await countBoletimNaoLidos(orgId);
  } catch {
    boletimUnreadCount = 0;
  }

  try {
    chatUnreadCount = await countChatNaoLidas(orgId);
  } catch {
    chatUnreadCount = 0;
  }

  try {
    docAlertCount = await countDocumentosAlertaMenu(orgId);
  } catch {
    docAlertCount = 0;
  }

  try {
    const [{ total }] = await db
      .select({ total: sql<number>`cast(count(*) as integer)` })
      .from(notificacoes)
      .where(
        and(eq(notificacoes.organizationId, orgId), eq(notificacoes.lida, false)),
      );
    unreadNotificationsCount = Number(total ?? 0);
  } catch {
    unreadNotificationsCount = 0;
  }

  return (
    <html lang="pt-BR" className={inter.variable}>
      <body className="min-h-screen antialiased">
        <AppShell
          boletimUnreadCount={boletimUnreadCount}
          chatUnreadCount={chatUnreadCount}
          docAlertCount={docAlertCount}
          unreadNotificationsCount={unreadNotificationsCount}
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}

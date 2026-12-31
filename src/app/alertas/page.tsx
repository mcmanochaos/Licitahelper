import { desc, eq } from "drizzle-orm";
import { AlertasView } from "@/components/alertas/alertas-view";
import { db } from "@/db";
import { alertasRegras, execucoesSync } from "@/db/schema";
import { getNotificationChannelsStatus } from "@/lib/notifications/dispatcher";
import { getPerfilEmpresa } from "@/lib/perfil/queries";
import { getSaudeSync } from "@/lib/pncp/health";
import { getOrganizationId } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function AlertasPage() {
  const orgId = getOrganizationId();
  const [regras, logs, perfil, saude] = await Promise.all([
    db
      .select()
      .from(alertasRegras)
      .where(eq(alertasRegras.organizationId, orgId))
      .orderBy(desc(alertasRegras.createdAt)),
    db
      .select()
      .from(execucoesSync)
      .orderBy(desc(execucoesSync.iniciadoAt))
      .limit(25),
    getPerfilEmpresa(orgId),
    getSaudeSync(),
  ]);

  return (
    <AlertasView
      initialRegras={regras}
      initialLogs={logs}
      initialChannels={getNotificationChannelsStatus()}
      initialPerfil={perfil}
      initialSaude={saude}
    />
  );
}

import type { CanalNotificacao, NotificacaoTipo } from "@/db/schema";

export interface NotificationEvent {
  organizationId: string;
  tipo: NotificacaoTipo;
  titulo: string;
  mensagem: string;
  linkInterno?: string | null;
  licitacaoId?: string | null;
  chaveDedup: string;
}

export interface NotificationSendResult {
  canal: CanalNotificacao;
  ok: boolean;
  created?: boolean;
  skipped?: boolean;
  error?: string;
}

export interface NotificationChannel {
  readonly id: CanalNotificacao;
  isConfigured(): boolean;
  send(event: NotificationEvent): Promise<NotificationSendResult>;
}

export interface ChannelStatus {
  id: CanalNotificacao;
  label: string;
  configured: boolean;
  hint: string;
}

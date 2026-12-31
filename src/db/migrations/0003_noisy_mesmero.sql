ALTER TABLE "boletim_itens" ADD COLUMN "familia" text;--> statement-breakpoint
ALTER TABLE "boletim_itens" ADD COLUMN "motivos" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "boletim_itens" ADD COLUMN "relevancia" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "execucoes_sync" ADD COLUMN "janela_inicio" date;--> statement-breakpoint
ALTER TABLE "execucoes_sync" ADD COLUMN "janela_fim" date;--> statement-breakpoint
ALTER TABLE "execucoes_sync" ADD COLUMN "modalidades" integer[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "execucoes_sync" ADD COLUMN "paginas_lidas" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "execucoes_sync" ADD COLUMN "total_esperado" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "execucoes_sync" ADD COLUMN "total_recebido" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "execucoes_sync" ADD COLUMN "cobertura_completa" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "execucoes_sync" ADD COLUMN "detalhe_modalidades" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "licitacoes" ADD COLUMN "ultima_vez_visto_em" timestamp with time zone;
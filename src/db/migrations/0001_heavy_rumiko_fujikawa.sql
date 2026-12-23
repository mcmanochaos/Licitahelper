CREATE TYPE "public"."analise_fonte" AS ENUM('PDF_UPLOAD', 'PNCP_ANEXO', 'OBJETO_PNCP');--> statement-breakpoint
CREATE TYPE "public"."analise_veredito" AS ENUM('PARTICIPAR', 'AVALIAR', 'EVITAR');--> statement-breakpoint
CREATE TYPE "public"."notificacao_tipo" AS ENUM('NOVA_LICITACAO', 'ALTERACAO_EDITAL', 'CERTIDAO_VENCIMENTO', 'PRAZO_PROXIMO', 'SYNC');--> statement-breakpoint
CREATE TYPE "public"."sync_status" AS ENUM('OK', 'PARCIAL', 'ERRO');--> statement-breakpoint
CREATE TYPE "public"."sync_tipo" AS ENUM('MANUAL', 'CRON');--> statement-breakpoint
CREATE TABLE "alertas_regras" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text DEFAULT 'default-workspace' NOT NULL,
	"nome" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"palavras_inclusao" text[] DEFAULT '{}' NOT NULL,
	"palavras_exclusao" text[] DEFAULT '{}' NOT NULL,
	"ufs" text[] DEFAULT '{}' NOT NULL,
	"modalidades" text[] DEFAULT '{}' NOT NULL,
	"valor_min" numeric(18, 2),
	"valor_max" numeric(18, 2),
	"score_minimo" integer,
	"canais" text[] DEFAULT '{"IN_APP"}' NOT NULL,
	"ultimo_disparo_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "analises_edital" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"licitacao_id" uuid NOT NULL,
	"fonte" "analise_fonte" DEFAULT 'OBJETO_PNCP' NOT NULL,
	"arquivo_nome" text,
	"resumo_executivo" text NOT NULL,
	"veredito" "analise_veredito" DEFAULT 'AVALIAR' NOT NULL,
	"score_ia" integer DEFAULT 50 NOT NULL,
	"justificativa_score" text DEFAULT '' NOT NULL,
	"exigencias_habilitacao" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"prazos_criticos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"armadilhas_riscos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"itens_extraidos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "execucoes_sync" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" "sync_tipo" DEFAULT 'MANUAL' NOT NULL,
	"status" "sync_status" DEFAULT 'OK' NOT NULL,
	"novas_licitacoes" integer DEFAULT 0 NOT NULL,
	"licitacoes_atualizadas" integer DEFAULT 0 NOT NULL,
	"alertas_gerados" integer DEFAULT 0 NOT NULL,
	"erro_detalhe" text,
	"iniciado_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finalizado_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "notificacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text DEFAULT 'default-workspace' NOT NULL,
	"tipo" "notificacao_tipo" NOT NULL,
	"titulo" text NOT NULL,
	"mensagem" text NOT NULL,
	"link_interno" text,
	"licitacao_id" uuid,
	"lida" boolean DEFAULT false NOT NULL,
	"chave_dedup" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "perfil_empresa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text DEFAULT 'default-workspace' NOT NULL,
	"razao_social" text DEFAULT '' NOT NULL,
	"cnpj" varchar(14) DEFAULT '' NOT NULL,
	"uf_base" char(2) DEFAULT 'SP' NOT NULL,
	"municipio_base" text DEFAULT '' NOT NULL,
	"palavras_atuacao" text[] DEFAULT '{}' NOT NULL,
	"palavras_exclusao" text[] DEFAULT '{}' NOT NULL,
	"ufs_atendidas" text[] DEFAULT '{}' NOT NULL,
	"modalidades_preferidas" text[] DEFAULT '{}' NOT NULL,
	"valor_minimo" numeric(18, 2),
	"valor_maximo" numeric(18, 2),
	"resumo_capacidade" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "analises_edital" ADD CONSTRAINT "analises_edital_licitacao_id_licitacoes_id_fk" FOREIGN KEY ("licitacao_id") REFERENCES "public"."licitacoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_licitacao_id_licitacoes_id_fk" FOREIGN KEY ("licitacao_id") REFERENCES "public"."licitacoes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "alertas_regras_org_ativo_idx" ON "alertas_regras" USING btree ("organization_id","ativo");--> statement-breakpoint
CREATE INDEX "analises_edital_licitacao_created_idx" ON "analises_edital" USING btree ("licitacao_id","created_at");--> statement-breakpoint
CREATE INDEX "execucoes_sync_iniciado_idx" ON "execucoes_sync" USING btree ("iniciado_at");--> statement-breakpoint
CREATE UNIQUE INDEX "notificacoes_chave_dedup_uidx" ON "notificacoes" USING btree ("chave_dedup");--> statement-breakpoint
CREATE INDEX "notificacoes_org_lida_created_idx" ON "notificacoes" USING btree ("organization_id","lida","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "perfil_empresa_org_uidx" ON "perfil_empresa" USING btree ("organization_id");
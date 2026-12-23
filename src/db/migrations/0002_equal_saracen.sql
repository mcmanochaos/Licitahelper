CREATE TYPE "public"."boletim_slot" AS ENUM('09H', '13H', '18H', 'MANUAL');--> statement-breakpoint
CREATE TYPE "public"."chat_portal" AS ENUM('COMPRAS_GOV', 'PORTAL_CP', 'BLL', 'LICITACOES_E', 'LICITAR_DIGITAL', 'BBMNET', 'OUTRO');--> statement-breakpoint
CREATE TYPE "public"."chat_remetente" AS ENUM('PREGOEIRO', 'SISTEMA', 'LICITANTE', 'OUTRO');--> statement-breakpoint
CREATE TABLE "boletim_itens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"boletim_id" uuid NOT NULL,
	"licitacao_id" uuid NOT NULL,
	"regra_alerta_id" uuid,
	"lido" boolean DEFAULT false NOT NULL,
	"descartado" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "boletins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text DEFAULT 'default-workspace' NOT NULL,
	"data_referencia" date NOT NULL,
	"slot" "boletim_slot" NOT NULL,
	"total_novas" integer DEFAULT 0 NOT NULL,
	"enviado_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_mensagens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"monitoramento_id" uuid NOT NULL,
	"remetente" "chat_remetente" DEFAULT 'OUTRO' NOT NULL,
	"autor_nome" text,
	"conteudo" text NOT NULL,
	"enviada_em" timestamp with time zone NOT NULL,
	"critica" boolean DEFAULT false NOT NULL,
	"lida" boolean DEFAULT false NOT NULL,
	"hash_unico" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_monitoramentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text DEFAULT 'default-workspace' NOT NULL,
	"oportunidade_id" uuid NOT NULL,
	"portal" "chat_portal" DEFAULT 'OUTRO' NOT NULL,
	"url_sala" text NOT NULL,
	"identificador_externo" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"ultima_verificacao_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "edital_perguntas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"licitacao_id" uuid NOT NULL,
	"pergunta" text NOT NULL,
	"resposta" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "boletim_itens" ADD CONSTRAINT "boletim_itens_boletim_id_boletins_id_fk" FOREIGN KEY ("boletim_id") REFERENCES "public"."boletins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boletim_itens" ADD CONSTRAINT "boletim_itens_licitacao_id_licitacoes_id_fk" FOREIGN KEY ("licitacao_id") REFERENCES "public"."licitacoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boletim_itens" ADD CONSTRAINT "boletim_itens_regra_alerta_id_alertas_regras_id_fk" FOREIGN KEY ("regra_alerta_id") REFERENCES "public"."alertas_regras"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_mensagens" ADD CONSTRAINT "chat_mensagens_monitoramento_id_chat_monitoramentos_id_fk" FOREIGN KEY ("monitoramento_id") REFERENCES "public"."chat_monitoramentos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_monitoramentos" ADD CONSTRAINT "chat_monitoramentos_oportunidade_id_oportunidades_id_fk" FOREIGN KEY ("oportunidade_id") REFERENCES "public"."oportunidades"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "edital_perguntas" ADD CONSTRAINT "edital_perguntas_licitacao_id_licitacoes_id_fk" FOREIGN KEY ("licitacao_id") REFERENCES "public"."licitacoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "boletim_itens_boletim_licitacao_uidx" ON "boletim_itens" USING btree ("boletim_id","licitacao_id");--> statement-breakpoint
CREATE INDEX "boletim_itens_status_idx" ON "boletim_itens" USING btree ("boletim_id","lido","descartado");--> statement-breakpoint
CREATE INDEX "boletim_itens_licitacao_idx" ON "boletim_itens" USING btree ("licitacao_id");--> statement-breakpoint
CREATE INDEX "boletins_org_created_idx" ON "boletins" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "chat_mensagens_hash_unico_uidx" ON "chat_mensagens" USING btree ("hash_unico");--> statement-breakpoint
CREATE INDEX "chat_mensagens_mon_enviada_idx" ON "chat_mensagens" USING btree ("monitoramento_id","enviada_em");--> statement-breakpoint
CREATE INDEX "chat_mensagens_lida_critica_idx" ON "chat_mensagens" USING btree ("lida","critica");--> statement-breakpoint
CREATE INDEX "chat_monitoramentos_org_ativo_idx" ON "chat_monitoramentos" USING btree ("organization_id","ativo");--> statement-breakpoint
CREATE INDEX "chat_monitoramentos_oportunidade_idx" ON "chat_monitoramentos" USING btree ("oportunidade_id");--> statement-breakpoint
CREATE INDEX "chat_monitoramentos_identificador_idx" ON "chat_monitoramentos" USING btree ("identificador_externo");--> statement-breakpoint
CREATE INDEX "edital_perguntas_licitacao_created_idx" ON "edital_perguntas" USING btree ("licitacao_id","created_at");
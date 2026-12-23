CREATE TYPE "public"."documento_categoria" AS ENUM('CERTIDAO_FEDERAL', 'CERTIDAO_ESTADUAL', 'CERTIDAO_MUNICIPAL', 'FGTS', 'TRABALHISTA', 'BALANCO', 'CONTRATO_SOCIAL', 'ATESTADO_TECNICO', 'PROCURACAO', 'OUTRO');--> statement-breakpoint
CREATE TYPE "public"."oportunidade_documento_status" AS ENUM('PENDENTE', 'ANEXADO', 'NAO_APLICAVEL');--> statement-breakpoint
CREATE TYPE "public"."oportunidade_evento_tipo" AS ENUM('ABERTURA', 'IMPUGNACAO', 'ESCLARECIMENTO', 'DISPUTA', 'ENTREGA', 'OUTRO');--> statement-breakpoint
CREATE TYPE "public"."oportunidade_prioridade" AS ENUM('BAIXA', 'MEDIA', 'ALTA');--> statement-breakpoint
CREATE TYPE "public"."oportunidade_status" AS ENUM('TRIAGEM', 'ANALISE', 'PROPOSTA', 'DISPUTA', 'GANHA', 'PERDIDA', 'DESCARTADA');--> statement-breakpoint
CREATE TABLE "documentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text DEFAULT 'default-workspace' NOT NULL,
	"nome" text NOT NULL,
	"categoria" "documento_categoria" NOT NULL,
	"numero_documento" text,
	"orgao_emissor" text,
	"data_emissao" date,
	"data_validade" date,
	"arquivo_url" text NOT NULL,
	"mime_type" text NOT NULL,
	"tamanho_bytes" integer NOT NULL,
	"observacoes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "filtros_salvos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text DEFAULT 'default-workspace' NOT NULL,
	"nome" text NOT NULL,
	"palavras_inclusao" text[] DEFAULT '{}' NOT NULL,
	"palavras_exclusao" text[] DEFAULT '{}' NOT NULL,
	"ufs" text[] DEFAULT '{}' NOT NULL,
	"modalidades" text[] DEFAULT '{}' NOT NULL,
	"valor_min" numeric(18, 2),
	"valor_max" numeric(18, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "itens_licitacao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"licitacao_id" uuid NOT NULL,
	"numero_item" integer NOT NULL,
	"descricao" text NOT NULL,
	"quantidade" numeric(18, 4),
	"unidade" text,
	"valor_unitario_estimado" numeric(18, 4),
	"valor_total" numeric(18, 2)
);
--> statement-breakpoint
CREATE TABLE "licitacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numero_controle_pncp" text NOT NULL,
	"cnpj_orgao" varchar(14) NOT NULL,
	"razao_social_orgao" text NOT NULL,
	"uf" char(2) NOT NULL,
	"municipio" text,
	"modalidade" text NOT NULL,
	"codigo_modalidade" integer,
	"objeto" text NOT NULL,
	"valor_estimado" numeric(18, 2),
	"data_publicacao" timestamp with time zone,
	"data_abertura_proposta" timestamp with time zone,
	"data_encerramento_proposta" timestamp with time zone,
	"status" text NOT NULL,
	"url_edital" text,
	"origem" text DEFAULT 'PNCP' NOT NULL,
	"ano_compra" integer,
	"sequencial_compra" integer,
	"numero_compra" text,
	"modo_disputa" text,
	"srp" boolean,
	"itens_sincronizados_em" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oportunidade_documentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"oportunidade_id" uuid NOT NULL,
	"documento_id" uuid,
	"nome_exigido" text NOT NULL,
	"obrigatorio" boolean DEFAULT true NOT NULL,
	"status" "oportunidade_documento_status" DEFAULT 'PENDENTE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oportunidade_eventos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"oportunidade_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"tipo" "oportunidade_evento_tipo" DEFAULT 'OUTRO' NOT NULL,
	"data_hora" timestamp with time zone NOT NULL,
	"concluido" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oportunidade_notas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"oportunidade_id" uuid NOT NULL,
	"autor" text DEFAULT 'Equipe' NOT NULL,
	"conteudo" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oportunidades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text DEFAULT 'default-workspace' NOT NULL,
	"licitacao_id" uuid NOT NULL,
	"status" "oportunidade_status" DEFAULT 'TRIAGEM' NOT NULL,
	"favorito" boolean DEFAULT false NOT NULL,
	"prioridade" "oportunidade_prioridade" DEFAULT 'MEDIA' NOT NULL,
	"valor_proposta" numeric(18, 2),
	"motivo_perda" text,
	"responsavel" text,
	"ordem" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "itens_licitacao" ADD CONSTRAINT "itens_licitacao_licitacao_id_licitacoes_id_fk" FOREIGN KEY ("licitacao_id") REFERENCES "public"."licitacoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oportunidade_documentos" ADD CONSTRAINT "oportunidade_documentos_oportunidade_id_oportunidades_id_fk" FOREIGN KEY ("oportunidade_id") REFERENCES "public"."oportunidades"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oportunidade_documentos" ADD CONSTRAINT "oportunidade_documentos_documento_id_documentos_id_fk" FOREIGN KEY ("documento_id") REFERENCES "public"."documentos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oportunidade_eventos" ADD CONSTRAINT "oportunidade_eventos_oportunidade_id_oportunidades_id_fk" FOREIGN KEY ("oportunidade_id") REFERENCES "public"."oportunidades"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oportunidade_notas" ADD CONSTRAINT "oportunidade_notas_oportunidade_id_oportunidades_id_fk" FOREIGN KEY ("oportunidade_id") REFERENCES "public"."oportunidades"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oportunidades" ADD CONSTRAINT "oportunidades_licitacao_id_licitacoes_id_fk" FOREIGN KEY ("licitacao_id") REFERENCES "public"."licitacoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "documentos_org_categoria_idx" ON "documentos" USING btree ("organization_id","categoria");--> statement-breakpoint
CREATE INDEX "documentos_org_validade_idx" ON "documentos" USING btree ("organization_id","data_validade");--> statement-breakpoint
CREATE INDEX "filtros_salvos_org_idx" ON "filtros_salvos" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "itens_licitacao_licitacao_numero_uidx" ON "itens_licitacao" USING btree ("licitacao_id","numero_item");--> statement-breakpoint
CREATE INDEX "itens_licitacao_licitacao_idx" ON "itens_licitacao" USING btree ("licitacao_id");--> statement-breakpoint
CREATE UNIQUE INDEX "licitacoes_numero_controle_pncp_uidx" ON "licitacoes" USING btree ("numero_controle_pncp");--> statement-breakpoint
CREATE INDEX "licitacoes_uf_idx" ON "licitacoes" USING btree ("uf");--> statement-breakpoint
CREATE INDEX "licitacoes_modalidade_idx" ON "licitacoes" USING btree ("modalidade");--> statement-breakpoint
CREATE INDEX "licitacoes_data_abertura_idx" ON "licitacoes" USING btree ("data_abertura_proposta");--> statement-breakpoint
CREATE INDEX "licitacoes_data_encerramento_idx" ON "licitacoes" USING btree ("data_encerramento_proposta");--> statement-breakpoint
CREATE INDEX "licitacoes_valor_estimado_idx" ON "licitacoes" USING btree ("valor_estimado");--> statement-breakpoint
CREATE INDEX "licitacoes_status_idx" ON "licitacoes" USING btree ("status");--> statement-breakpoint
CREATE INDEX "oportunidade_documentos_oportunidade_idx" ON "oportunidade_documentos" USING btree ("oportunidade_id");--> statement-breakpoint
CREATE INDEX "oportunidade_documentos_documento_idx" ON "oportunidade_documentos" USING btree ("documento_id");--> statement-breakpoint
CREATE INDEX "oportunidade_eventos_oportunidade_data_idx" ON "oportunidade_eventos" USING btree ("oportunidade_id","data_hora");--> statement-breakpoint
CREATE INDEX "oportunidade_eventos_data_idx" ON "oportunidade_eventos" USING btree ("data_hora");--> statement-breakpoint
CREATE INDEX "oportunidade_notas_oportunidade_created_idx" ON "oportunidade_notas" USING btree ("oportunidade_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "oportunidades_org_licitacao_uidx" ON "oportunidades" USING btree ("organization_id","licitacao_id");--> statement-breakpoint
CREATE INDEX "oportunidades_org_status_ordem_idx" ON "oportunidades" USING btree ("organization_id","status","ordem");--> statement-breakpoint
CREATE INDEX "oportunidades_org_favorito_idx" ON "oportunidades" USING btree ("organization_id","favorito");
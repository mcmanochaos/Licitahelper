"use client";

import React, { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Upload } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { DocumentoCategoria } from "@/db/schema";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DOCUMENTO_CATEGORIA_OPTIONS } from "@/lib/constants/gestao";
import type { DocumentoComStatus } from "@/lib/documentos/queries";
import { validateUploadedFile } from "@/lib/documentos/validation";

const formSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome do documento."),
  categoria: z.string().min(1, "Selecione uma categoria."),
  numeroDocumento: z.string().optional(),
  orgaoEmissor: z.string().optional(),
  dataEmissao: z.string().optional(),
  dataValidade: z.string().optional(),
  observacoes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface DocumentoFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: DocumentoComStatus | null;
  onSaved: () => void;
}

export function DocumentoFormDialog({
  open,
  onOpenChange,
  editing,
  onSaved,
}: DocumentoFormDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      nome: "",
      categoria: "CERTIDAO_FEDERAL",
      numeroDocumento: "",
      orgaoEmissor: "",
      dataEmissao: "",
      dataValidade: "",
      observacoes: "",
    },
  });

  useEffect(() => {
    if (open) {
      setSelectedFile(null);
      setFileError(null);
      setServerError(null);
      if (editing) {
        reset({
          nome: editing.nome,
          categoria: editing.categoria,
          numeroDocumento: editing.numeroDocumento ?? "",
          orgaoEmissor: editing.orgaoEmissor ?? "",
          dataEmissao: editing.dataEmissao ?? "",
          dataValidade: editing.dataValidade ?? "",
          observacoes: editing.observacoes ?? "",
        });
      } else {
        reset({
          nome: "",
          categoria: "CERTIDAO_FEDERAL",
          numeroDocumento: "",
          orgaoEmissor: "",
          dataEmissao: "",
          dataValidade: "",
          observacoes: "",
        });
      }
    }
  }, [open, editing, reset]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const check = validateUploadedFile({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!check.ok) {
      setFileError(check.error);
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    setFileError(null);

    if (!editing && !selectedFile) {
      setFileError("Selecione um arquivo para upload (máx. 15 MB).");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("nome", values.nome);
      formData.append("categoria", values.categoria as DocumentoCategoria);
      formData.append("numeroDocumento", values.numeroDocumento ?? "");
      formData.append("orgaoEmissor", values.orgaoEmissor ?? "");
      formData.append("dataEmissao", values.dataEmissao ?? "");
      formData.append("dataValidade", values.dataValidade ?? "");
      formData.append("observacoes", values.observacoes ?? "");
      if (selectedFile) {
        formData.append("file", selectedFile);
      }

      const url = editing
        ? `/api/documentos/${editing.id}`
        : "/api/documentos";
      const method = editing ? "PUT" : "POST";

      const res = await fetch(url, { method, body: formData });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? "Erro ao salvar documento.");
      }

      onOpenChange(false);
      onSaved();
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Erro ao salvar documento.",
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {editing
              ? "Editar / Substituir versão do documento"
              : "Novo documento no Cofre"}
          </DialogTitle>
          <DialogDescription>
            Envie arquivos PDF, PNG, JPG, DOC, DOCX ou ZIP (limite de 15 MB).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="doc-nome">Nome do documento *</Label>
              <Input
                id="doc-nome"
                {...register("nome")}
                placeholder="Ex.: CND Federal RFB / PGFN"
              />
              {errors.nome && (
                <p className="text-xs text-red-600">{errors.nome.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-categoria">Categoria *</Label>
              <select
                id="doc-categoria"
                {...register("categoria")}
                className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm text-slate-900 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              >
                {DOCUMENTO_CATEGORIA_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-numero">Número / Código</Label>
              <Input
                id="doc-numero"
                {...register("numeroDocumento")}
                placeholder="Ex.: 2026-RFB-00123"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="doc-orgao">Órgão emissor</Label>
              <Input
                id="doc-orgao"
                {...register("orgaoEmissor")}
                placeholder="Ex.: Receita Federal do Brasil"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-emissao">Data de emissão</Label>
              <Input id="doc-emissao" type="date" {...register("dataEmissao")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-validade">
                Data de validade (vazio = indeterminada)
              </Label>
              <Input
                id="doc-validade"
                type="date"
                {...register("dataValidade")}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="doc-file">
                Arquivo {editing ? "(opcional — substitui a versão atual)" : "*"}
              </Label>
              <label
                htmlFor="doc-file"
                className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/40"
              >
                <Upload className="h-5 w-5 text-slate-400" />
                <span className="mt-1 text-xs font-medium text-slate-700">
                  {selectedFile
                    ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} KB)`
                    : "Clique para selecionar PDF, PNG, JPG, DOC, DOCX ou ZIP"}
                </span>
                <input
                  id="doc-file"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.zip"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              {fileError && (
                <p className="text-xs text-red-600">{fileError}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="doc-obs">Observações</Label>
              <Textarea
                id="doc-obs"
                {...register("observacoes")}
                placeholder="Anotações internas ou instruções para renovação..."
              />
            </div>
          </div>

          {serverError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {serverError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? "Salvar alterações" : "Cadastrar documento"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import type { PerfilEmpresa } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MODALIDADES_PNCP, UFS_BRASIL } from "@/lib/constants/pncp";
import { cn } from "@/lib/utils";

interface PerfilEmpresaTabProps {
  initialPerfil: PerfilEmpresa | null;
}

export function PerfilEmpresaTab({ initialPerfil }: PerfilEmpresaTabProps) {
  const router = useRouter();
  const [razaoSocial, setRazaoSocial] = useState(
    initialPerfil?.razaoSocial ?? "",
  );
  const [cnpj, setCnpj] = useState(initialPerfil?.cnpj ?? "");
  const [ufBase, setUfBase] = useState(initialPerfil?.ufBase ?? "SP");
  const [municipioBase, setMunicipioBase] = useState(
    initialPerfil?.municipioBase ?? "",
  );
  const [palavrasAtuacao, setPalavrasAtuacao] = useState(
    (initialPerfil?.palavrasAtuacao ?? []).join(", "),
  );
  const [palavrasExclusao, setPalavrasExclusao] = useState(
    (initialPerfil?.palavrasExclusao ?? []).join(", "),
  );
  const [ufsAtendidas, setUfsAtendidas] = useState<string[]>(
    initialPerfil?.ufsAtendidas ?? [],
  );
  const [modalidadesPreferidas, setModalidadesPreferidas] = useState<string[]>(
    initialPerfil?.modalidadesPreferidas ?? [],
  );
  const [valorMinimo, setValorMinimo] = useState(
    initialPerfil?.valorMinimo ?? "",
  );
  const [valorMaximo, setValorMaximo] = useState(
    initialPerfil?.valorMaximo ?? "",
  );
  const [resumoCapacidade, setResumoCapacidade] = useState(
    initialPerfil?.resumoCapacidade ?? "",
  );

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const splitTerms = (raw: string) =>
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const toggleUf = (uf: string) => {
    setUfsAtendidas((prev) =>
      prev.includes(uf) ? prev.filter((u) => u !== uf) : [...prev, uf],
    );
  };

  const toggleModalidade = (nome: string) => {
    setModalidadesPreferidas((prev) =>
      prev.includes(nome) ? prev.filter((m) => m !== nome) : [...prev, nome],
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/perfil-empresa", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razaoSocial,
          cnpj,
          ufBase,
          municipioBase,
          palavrasAtuacao: splitTerms(palavrasAtuacao),
          palavrasExclusao: splitTerms(palavrasExclusao),
          ufsAtendidas,
          modalidadesPreferidas,
          valorMinimo: valorMinimo.trim() || null,
          valorMaximo: valorMaximo.trim() || null,
          resumoCapacidade: resumoCapacidade.trim() || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? "Erro ao salvar perfil.");
      }
      setFeedback("Perfil salvo! O Score Go/No-Go já reflete os novos critérios.");
      router.refresh();
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Erro ao salvar perfil.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-6">
      <form onSubmit={handleSave} className="space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Perfil da Empresa
          </h2>
          <p className="text-xs text-slate-500">
            Esses parâmetros alimentam diretamente o cálculo automático do{" "}
            <strong>Score Go/No-Go</strong> na Busca, no Kanban e nos Alertas.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="pf-razao">Razão Social</Label>
            <Input
              id="pf-razao"
              value={razaoSocial}
              onChange={(e) => setRazaoSocial(e.target.value)}
              placeholder="Ex.: TechGov Soluções Ltda"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-cnpj">CNPJ</Label>
            <Input
              id="pf-cnpj"
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
              placeholder="00.000.000/0001-00"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-uf">UF Base</Label>
            <select
              id="pf-uf"
              value={ufBase}
              onChange={(e) => setUfBase(e.target.value)}
              className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              {UFS_BRASIL.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="pf-municipio">Município Base</Label>
            <Input
              id="pf-municipio"
              value={municipioBase}
              onChange={(e) => setMunicipioBase(e.target.value)}
              placeholder="Ex.: São Paulo"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-vmin">Valor mínimo (R$)</Label>
            <Input
              id="pf-vmin"
              value={valorMinimo}
              onChange={(e) => setValorMinimo(e.target.value)}
              placeholder="Ex.: 50000"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-vmax">Valor máximo (R$)</Label>
            <Input
              id="pf-vmax"
              value={valorMaximo}
              onChange={(e) => setValorMaximo(e.target.value)}
              placeholder="Ex.: 2000000"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pf-atuacao">
              Palavras de atuação (+35 pts — separadas por vírgula)
            </Label>
            <Input
              id="pf-atuacao"
              value={palavrasAtuacao}
              onChange={(e) => setPalavrasAtuacao(e.target.value)}
              placeholder="notebook, nuvem, software, monitor"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-exclusao">
              Palavras de exclusão (-40 pts — separadas por vírgula)
            </Label>
            <Input
              id="pf-exclusao"
              value={palavrasExclusao}
              onChange={(e) => setPalavrasExclusao(e.target.value)}
              placeholder="locação, reforma, obra"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>UFs atendidas (+20 pts)</Label>
          <div className="flex flex-wrap gap-1.5">
            {UFS_BRASIL.map((uf) => {
              const active = ufsAtendidas.includes(uf);
              return (
                <button
                  key={uf}
                  type="button"
                  onClick={() => toggleUf(uf)}
                  className={cn(
                    "rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer",
                    active
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100",
                  )}
                >
                  {uf}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Modalidades preferidas</Label>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {MODALIDADES_PNCP.map((m) => (
              <label
                key={m.codigo}
                className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
              >
                <Checkbox
                  checked={modalidadesPreferidas.includes(m.nome)}
                  onCheckedChange={() => toggleModalidade(m.nome)}
                />
                {m.nome}
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pf-resumo">
            Resumo de capacidade técnica (contexto opcional)
          </Label>
          <Textarea
            id="pf-resumo"
            value={resumoCapacidade}
            onChange={(e) => setResumoCapacidade(e.target.value)}
            placeholder="Descreva atestados, certificações e escopo de entrega..."
          />
        </div>

        {feedback && (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {feedback}
          </p>
        )}

        <div className="flex justify-end">
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Salvar Perfil da Empresa
          </Button>
        </div>
      </form>
    </Card>
  );
}

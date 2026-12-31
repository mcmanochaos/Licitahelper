import { eq } from "drizzle-orm";
import { db } from "@/db";
import { perfilEmpresa, type PerfilEmpresa } from "@/db/schema";
import { getOrganizationId } from "@/lib/tenant";
import { PERFIL_PRIMEUP_PADRAO } from "./primeup";
import type { PerfilEmpresaInput } from "./validation";

/**
 * Lê o perfil da empresa. Na primeira leitura, sem perfil salvo, cria o
 * perfil padrão da PrimeUp — o app nunca opera com perfil vazio.
 */
export async function getPerfilEmpresa(
  organizationId: string = getOrganizationId(),
): Promise<PerfilEmpresa> {
  const [row] = await db
    .select()
    .from(perfilEmpresa)
    .where(eq(perfilEmpresa.organizationId, organizationId))
    .limit(1);
  if (row) return row;

  await db
    .insert(perfilEmpresa)
    .values({
      organizationId,
      razaoSocial: PERFIL_PRIMEUP_PADRAO.razaoSocial,
      cnpj: PERFIL_PRIMEUP_PADRAO.cnpj,
      ufBase: PERFIL_PRIMEUP_PADRAO.ufBase,
      municipioBase: PERFIL_PRIMEUP_PADRAO.municipioBase,
      palavrasAtuacao: [...PERFIL_PRIMEUP_PADRAO.palavrasAtuacao],
      palavrasExclusao: [...PERFIL_PRIMEUP_PADRAO.palavrasExclusao],
      ufsAtendidas: [...PERFIL_PRIMEUP_PADRAO.ufsAtendidas],
      modalidadesPreferidas: [
        ...PERFIL_PRIMEUP_PADRAO.modalidadesPreferidas,
      ],
      valorMinimo: PERFIL_PRIMEUP_PADRAO.valorMinimo,
      valorMaximo: PERFIL_PRIMEUP_PADRAO.valorMaximo,
      resumoCapacidade: PERFIL_PRIMEUP_PADRAO.resumoCapacidade,
    })
    .onConflictDoNothing();

  const [created] = await db
    .select()
    .from(perfilEmpresa)
    .where(eq(perfilEmpresa.organizationId, organizationId))
    .limit(1);
  return created;
}

export async function upsertPerfilEmpresa(
  input: PerfilEmpresaInput,
  organizationId: string = getOrganizationId(),
): Promise<PerfilEmpresa> {
  const now = new Date();
  const [saved] = await db
    .insert(perfilEmpresa)
    .values({
      organizationId,
      razaoSocial: input.razaoSocial,
      cnpj: input.cnpj,
      ufBase: input.ufBase,
      municipioBase: input.municipioBase,
      palavrasAtuacao: input.palavrasAtuacao,
      palavrasExclusao: input.palavrasExclusao,
      ufsAtendidas: input.ufsAtendidas,
      modalidadesPreferidas: input.modalidadesPreferidas,
      valorMinimo: input.valorMinimo ?? null,
      valorMaximo: input.valorMaximo ?? null,
      resumoCapacidade: input.resumoCapacidade,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: perfilEmpresa.organizationId,
      set: {
        razaoSocial: input.razaoSocial,
        cnpj: input.cnpj,
        ufBase: input.ufBase,
        municipioBase: input.municipioBase,
        palavrasAtuacao: input.palavrasAtuacao,
        palavrasExclusao: input.palavrasExclusao,
        ufsAtendidas: input.ufsAtendidas,
        modalidadesPreferidas: input.modalidadesPreferidas,
        valorMinimo: input.valorMinimo ?? null,
        valorMaximo: input.valorMaximo ?? null,
        resumoCapacidade: input.resumoCapacidade,
        updatedAt: now,
      },
    })
    .returning();

  return saved;
}

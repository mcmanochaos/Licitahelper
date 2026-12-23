import { eq } from "drizzle-orm";
import { db } from "@/db";
import { perfilEmpresa, type PerfilEmpresa } from "@/db/schema";
import { getOrganizationId } from "@/lib/tenant";
import type { PerfilEmpresaInput } from "./validation";

export async function getPerfilEmpresa(
  organizationId: string = getOrganizationId(),
): Promise<PerfilEmpresa | null> {
  const [row] = await db
    .select()
    .from(perfilEmpresa)
    .where(eq(perfilEmpresa.organizationId, organizationId))
    .limit(1);
  return row ?? null;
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

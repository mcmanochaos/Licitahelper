import { z } from "zod";

const optionalMoney = z
  .union([z.number().nonnegative(), z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === "") return null;
    const num =
      typeof val === "number"
        ? val
        : Number(val.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(num) && num >= 0 ? num.toFixed(2) : null;
  });

export const perfilEmpresaSchema = z.object({
  razaoSocial: z.string().trim().max(200).optional().default(""),
  cnpj: z
    .string()
    .optional()
    .default("")
    .transform((v) => v.replace(/\D/g, "").slice(0, 14)),
  ufBase: z
    .string()
    .trim()
    .max(2)
    .optional()
    .default("SP")
    .transform((v) => (v.length === 2 ? v.toUpperCase() : "SP")),
  municipioBase: z.string().trim().max(120).optional().default(""),
  palavrasAtuacao: z
    .array(z.string().trim().min(1))
    .optional()
    .default([])
    .transform((arr) => Array.from(new Set(arr))),
  palavrasExclusao: z
    .array(z.string().trim().min(1))
    .optional()
    .default([])
    .transform((arr) => Array.from(new Set(arr))),
  ufsAtendidas: z
    .array(z.string().trim().length(2))
    .optional()
    .default([])
    .transform((arr) => Array.from(new Set(arr.map((u) => u.toUpperCase())))),
  modalidadesPreferidas: z
    .array(z.string().trim().min(1))
    .optional()
    .default([])
    .transform((arr) => Array.from(new Set(arr))),
  valorMinimo: optionalMoney,
  valorMaximo: optionalMoney,
  resumoCapacidade: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type PerfilEmpresaInput = z.infer<typeof perfilEmpresaSchema>;

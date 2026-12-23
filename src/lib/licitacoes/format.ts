export function formatCurrencyBRL(
  value: string | number | null | undefined,
): string {
  if (value === null || value === undefined || value === "") {
    return "Não informado / Sigiloso";
  }
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return "Não informado / Sigiloso";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(num);
}

export function formatNumberPtBr(
  value: string | number | null | undefined,
  maxFractionDigits = 4,
): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return "—";
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: maxFractionDigits,
  }).format(num);
}

export function formatCNPJ(cnpj: string | null | undefined): string {
  if (!cnpj) return "—";
  const digits = cnpj.replace(/\D/g, "").padStart(14, "0").slice(0, 14);
  return digits.replace(
    /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
    "$1.$2.$3/$4-$5",
  );
}

export function formatDateTimePtBr(
  value: Date | string | null | undefined,
): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export function formatDatePtBr(
  value: Date | string | null | undefined,
): string {
  if (!value) return "—";
  if (typeof value === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
    if (match) {
      return `${match[3]}/${match[2]}/${match[1]}`;
    }
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
  }).format(date);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface DeadlineInfo {
  label: string;
  tone: "urgent" | "warning" | "ok" | "closed" | "none";
  badgeClass: string;
}

export function getDeadlineInfo(
  target: Date | string | null | undefined,
  now: Date = new Date(),
): DeadlineInfo {
  if (!target) {
    return {
      label: "Sem prazo definido",
      tone: "none",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
    };
  }
  const date = target instanceof Date ? target : new Date(target);
  if (Number.isNaN(date.getTime())) {
    return {
      label: "Sem prazo definido",
      tone: "none",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
    };
  }

  const diffMs = date.getTime() - now.getTime();
  if (diffMs <= 0) {
    return {
      label: "Encerrada",
      tone: "closed",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
    };
  }

  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;

  if (totalHours < 48) {
    const label =
      totalHours < 1
        ? "Encerra em < 1h"
        : days === 0
          ? `Encerra em ${totalHours}h`
          : `Encerra em ${days}d ${hours}h`;
    return {
      label,
      tone: "urgent",
      badgeClass: "bg-red-100 text-red-800 border-red-200",
    };
  }

  if (days < 7) {
    return {
      label: `${days}d ${hours}h restantes`,
      tone: "warning",
      badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    };
  }

  return {
    label: `${days} dias restantes`,
    tone: "ok",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
  };
}

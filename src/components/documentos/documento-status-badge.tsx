import { cn } from "@/lib/utils";

interface DocumentoStatusBadgeProps {
  label: string;
  detalhe?: string;
  badgeClass: string;
  showDetalhe?: boolean;
}

export function DocumentoStatusBadge({
  label,
  detalhe,
  badgeClass,
  showDetalhe = false,
}: DocumentoStatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        badgeClass,
      )}
      title={detalhe}
    >
      {label}
      {showDetalhe && detalhe ? (
        <span className="font-normal opacity-80">· {detalhe}</span>
      ) : null}
    </span>
  );
}

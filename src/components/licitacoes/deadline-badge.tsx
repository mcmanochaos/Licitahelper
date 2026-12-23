import { Clock } from "lucide-react";
import { getDeadlineInfo } from "@/lib/licitacoes/format";
import { cn } from "@/lib/utils";

interface DeadlineBadgeProps {
  target: Date | string | null | undefined;
  className?: string;
}

export function DeadlineBadge({ target, className }: DeadlineBadgeProps) {
  const info = getDeadlineInfo(target);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        info.badgeClass,
        className,
      )}
    >
      <Clock className="h-3 w-3" />
      {info.label}
    </span>
  );
}

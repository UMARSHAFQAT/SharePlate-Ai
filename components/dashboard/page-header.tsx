import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow && <div className="mb-2">{eyebrow}</div>}
        <h1 className="text-3xl font-extrabold sm:text-[38px] sm:leading-[1.1]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[15px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export type MetricTone = "green" | "orange" | "pink" | "sky" | "sun" | "neutral";

const TONE_TILE: Record<MetricTone, string> = {
  green: "bg-mint text-emerald-dark",
  orange: "bg-tangerine-soft text-tangerine-dark",
  pink: "bg-coral-soft text-coral-dark",
  sky: "bg-sky-soft text-sky",
  sun: "bg-sun-soft text-[#9A6B00]",
  neutral: "bg-sand text-forest",
};

export function MetricCard({
  label,
  value,
  hint,
  icon,
  accent,
  tone = "neutral",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: React.ReactNode;
  accent?: boolean;
  tone?: MetricTone;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl border p-5 shadow-soft",
        accent ? "border-forest bg-forest text-white" : "border-line bg-white",
      )}
    >
      <div className="flex items-center justify-between">
        <p className={cn("text-[13px] font-medium", accent ? "text-white/70" : "text-muted")}>{label}</p>
        <span
          className={cn(
            "grid size-10 place-items-center rounded-full [&_svg]:size-[18px]",
            accent ? "bg-lime text-forest" : TONE_TILE[tone],
          )}
        >
          {icon}
        </span>
      </div>
      <p className={cn("mt-3 font-display text-[28px] font-extrabold leading-none tracking-tight tabular", accent && "text-white")}>{value}</p>
      {hint && <div className={cn("mt-2.5 text-xs", accent ? "text-white/60" : "text-muted")}>{hint}</div>}
    </div>
  );
}

export function MetricSkeletons() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-3xl border border-line bg-white p-5">
          <div className="skeleton h-3 w-24 rounded" />
          <div className="skeleton mt-4 h-7 w-20 rounded" />
          <div className="skeleton mt-3 h-3 w-28 rounded" />
        </div>
      ))}
    </div>
  );
}

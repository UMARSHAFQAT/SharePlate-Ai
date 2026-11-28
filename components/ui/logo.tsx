import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * SharePlate mark: a plate with a heart in the middle, split into two halves —
 * tangerine (sold at a discount) and green (donated). One plate, shared two ways.
 */
export function LogoMark({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  const tile = tone === "dark" ? "#0F3D2E" : "#C9F36A";
  const plate = tone === "dark" ? "#FBFAF5" : "#FFFFFF";
  const rim = tone === "dark" ? "#C9F36A" : "#0F3D2E";
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <rect width="32" height="32" rx="10" fill={tile} />
      {/* plate */}
      <circle cx="16" cy="16" r="11" fill={plate} />
      <circle cx="16" cy="16" r="8.4" fill="none" stroke={rim} strokeWidth="1.4" opacity="0.55" />
      {/* heart, split into sell + donate halves */}
      <path d="M16 22.2 C 12.4 19.6 10.6 17.6 10.6 15.3 C 10.6 13.5 11.9 12.2 13.5 12.2 C 14.6 12.2 15.5 12.8 16 13.7 Z" fill="#FF8A1F" />
      <path d="M16 22.2 C 19.6 19.6 21.4 17.6 21.4 15.3 C 21.4 13.5 20.1 12.2 18.5 12.2 C 17.4 12.2 16.5 12.8 16 13.7 Z" fill="#0F9A5A" />
    </svg>
  );
}

export function Logo({ href = "/", tone = "dark", className }: { href?: string; tone?: "dark" | "light"; className?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)} aria-label="SharePlate AI home">
      <LogoMark tone={tone} className="transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-rotate-12 group-hover:scale-110" />
      <span className={cn("font-display text-[18px] font-extrabold tracking-tight", tone === "dark" ? "text-forest" : "text-white")}>
        SharePlate
        <span className={cn("ml-1 rounded-full px-1.5 py-0.5 text-[11px] font-bold align-[2px]", tone === "dark" ? "bg-lime text-forest" : "bg-lime text-forest")}>
          AI
        </span>
      </span>
    </Link>
  );
}

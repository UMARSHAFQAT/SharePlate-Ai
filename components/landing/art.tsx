import { cn } from "@/lib/utils";

/** Oversized concentric ring used as a bold decorative shape. */
export function Ring({ className, stroke = 28 }: { className?: string; stroke?: number }) {
  return (
    <svg viewBox="0 0 200 200" className={cn("pointer-events-none", className)} aria-hidden>
      <circle cx="100" cy="100" r={100 - stroke / 2} fill="none" stroke="currentColor" strokeWidth={stroke} />
    </svg>
  );
}

/** Soft organic blob. */
export function Blob({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={cn("pointer-events-none", className)} aria-hidden>
      <path
        fill="currentColor"
        d="M44.7,-58.6C57.4,-49.5,66.8,-35.6,71.2,-20.1C75.6,-4.6,75,12.4,68.4,26.8C61.8,41.2,49.2,53,34.7,61.2C20.2,69.4,3.8,74,-12.9,72.6C-29.6,71.2,-46.6,63.8,-58.4,51.1C-70.2,38.4,-76.8,20.4,-76.1,3C-75.4,-14.4,-67.4,-31.2,-55.4,-40.6C-43.4,-50,-27.4,-52,-12.6,-58.1C2.2,-64.2,32,-67.7,44.7,-58.6Z"
        transform="translate(100 100)"
      />
    </svg>
  );
}

/** Hand-drawn style underline. */
export function Squiggle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 18" className={cn("pointer-events-none", className)} preserveAspectRatio="none" aria-hidden>
      <path d="M3 12 C 50 3, 90 17, 140 9 S 240 3, 297 10" stroke="currentColor" strokeWidth="6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

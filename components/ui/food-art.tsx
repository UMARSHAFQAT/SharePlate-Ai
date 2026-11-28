import Image from "next/image";
import { Apple, Croissant, CupSoda, Milk, Soup, Wheat } from "lucide-react";
import { CATEGORY_PHOTO } from "@/lib/constants";
import type { FoodCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<FoodCategory, typeof Soup> = {
  prepared_meals: Soup,
  bakery: Croissant,
  produce: Apple,
  dairy: Milk,
  pantry: Wheat,
  beverages: CupSoda,
};

/**
 * Food photo for a listing. Uses the listing's own photo (a local file or an
 * uploaded data URL) and falls back to a real photo for its category, so the
 * interface never shows an empty placeholder or depends on remote URLs.
 */
export function FoodArt({
  category,
  image,
  alt,
  className,
  sizes,
  priority,
}: {
  category: FoodCategory;
  image?: string;
  alt: string;
  className?: string;
  /** Rendered width hint for responsive loading. Inferred for small thumbnails. */
  sizes?: string;
  priority?: boolean;
  /** @deprecated kept for compatibility with older call sites. */
  iconClassName?: string;
}) {
  const src = image || CATEGORY_PHOTO[category];
  const thumb = /\bsize-(\d+)\b/.test(className ?? "");
  return (
    <div className={cn("relative overflow-hidden bg-sand", className)}>
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        sizes={sizes ?? (thumb ? "96px" : "(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 640px")}
        // Uploaded photos are data URLs, which the optimizer can't resize.
        unoptimized={src.startsWith("data:")}
        className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:scale-[1.06]"
      />
    </div>
  );
}

export function CategoryIcon({ category, className }: { category: FoodCategory; className?: string }) {
  const Icon = ICONS[category];
  return <Icon className={className} aria-hidden />;
}

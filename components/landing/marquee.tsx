import { HandHeart, Leaf, ShoppingBag, Split, Sparkles, Truck } from "lucide-react";

const ITEMS = [
  { label: "Sell at a discount", icon: ShoppingBag },
  { label: "Donate for free", icon: HandHeart },
  { label: "Split one batch", icon: Split },
  { label: "Less food waste", icon: Leaf },
  { label: "Smart NGO matching", icon: Sparkles },
  { label: "Every pickup tracked", icon: Truck },
];

/** Endless scrolling band of the core promises. Decorative; content is repeated elsewhere. */
export function Marquee() {
  const row = [...ITEMS, ...ITEMS];
  return (
    <div className="relative -mt-px overflow-hidden bg-lime py-4" aria-hidden>
      <div className="flex w-max animate-marquee gap-10 pr-10 hover:[animation-play-state:paused]">
        {[...row, ...row].map((item, i) => (
          <span key={i} className="flex shrink-0 items-center gap-3 font-display text-xl font-extrabold text-forest sm:text-2xl">
            <item.icon className="size-6 text-coral" strokeWidth={2.4} />
            {item.label}
            <span className="ml-7 size-2 rounded-full bg-forest/30" />
          </span>
        ))}
      </div>
    </div>
  );
}

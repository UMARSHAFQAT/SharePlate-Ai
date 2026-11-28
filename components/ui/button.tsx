import Link from "next/link";
import { forwardRef } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "lime" | "danger" | "outline-light" | "coral" | "white";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[background-color,color,box-shadow,transform,border-color] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0";

const variants: Record<Variant, string> = {
  primary: "bg-forest text-white shadow-soft hover:bg-forest-700",
  secondary: "border border-line-strong bg-white text-ink shadow-soft hover:border-ink/25 hover:bg-ivory",
  ghost: "text-ink hover:bg-sand",
  lime: "bg-lime text-forest hover:bg-[#bdec52]",
  coral: "bg-coral text-white shadow-soft hover:bg-coral-dark",
  white: "bg-white text-forest shadow-soft hover:bg-lime",
  danger: "bg-danger text-white shadow-soft hover:bg-danger-ink",
  "outline-light": "border border-white/25 text-white hover:border-white/50 hover:bg-white/5",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3.5 text-[13px] [&_svg]:size-3.5",
  md: "h-10 px-5 text-sm [&_svg]:size-4",
  lg: "h-13 px-7 text-base [&_svg]:size-[18px]",
  icon: "size-10 [&_svg]:size-[18px]",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, className, children, disabled, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonClasses(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Loader2 className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: React.ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return (
    <Link href={href} className={buttonClasses(variant, size, className)} {...props}>
      {children}
    </Link>
  );
}

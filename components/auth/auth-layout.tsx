import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

/** Split layout for sign-in, sign-up and account-status pages. */
export function AuthLayout({
  children,
  wide,
  photo = "/food/cat-bakery.jpg",
  quote = "The best food donation is the one that arrives while it's still good.",
}: {
  children: React.ReactNode;
  wide?: boolean;
  photo?: string;
  quote?: string;
}) {
  return (
    <main className={cn("grid min-h-dvh", wide ? "lg:grid-cols-[1.35fr_1fr]" : "lg:grid-cols-2")}>
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className={cn("mx-auto flex w-full flex-1 flex-col justify-center py-12", wide ? "max-w-2xl" : "max-w-md")}>{children}</div>
        <Link href="/" className="text-sm text-muted hover:text-ink">
          ← Back to home
        </Link>
      </div>
      <div className="relative hidden overflow-hidden bg-forest lg:block">
        <Image src={photo} alt="" fill priority sizes="50vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/55 to-forest/10" aria-hidden />
        <div className="relative flex h-full flex-col justify-end p-14">
          <p className="max-w-md font-display text-3xl font-bold leading-snug text-white">&ldquo;{quote}&rdquo;</p>
          <p className="mt-4 text-sm text-white/60">SharePlate AI</p>
        </div>
      </div>
    </main>
  );
}

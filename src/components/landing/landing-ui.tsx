import Link from "next/link";
import { HiArrowUpRight } from "react-icons/hi2";
import { cn } from "@/lib/utils";

/** Small label above a section heading, between two blue dashes. */
export function Eyebrow({
  children,
  align = "center",
  tone = "blue",
}: {
  children: React.ReactNode;
  align?: "center" | "left";
  tone?: "blue" | "light";
}) {
  return (
    <p
      className={cn(
        "landing-eyebrow inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em]",
        align === "left" && "is-left",
        tone === "blue" ? "text-(--l-blue)" : "text-blue-100",
      )}
    >
      <span className={tone === "blue" ? "text-(--l-ink)" : "text-white"}>{children}</span>
    </p>
  );
}

/** Eyebrow + heading; the heading's lines rise in on scroll (data-split). */
export function SectionHeading({
  eyebrow,
  heading,
  align = "center",
  tone = "dark",
  id,
  className,
}: {
  eyebrow: string;
  heading: string;
  align?: "center" | "left";
  tone?: "dark" | "light";
  id?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4", align === "center" ? "items-center text-center" : "items-start", className)}>
      <Eyebrow align={align} tone={tone === "dark" ? "blue" : "light"}>
        {eyebrow}
      </Eyebrow>
      <h2
        id={id}
        data-split
        className={cn(
          "max-w-2xl text-balance text-4xl font-bold leading-[1.08] tracking-[-0.02em] sm:text-5xl",
          tone === "light" && "text-white",
        )}
      >
        {heading}
      </h2>
    </div>
  );
}

const pillTone = {
  blue: {
    pill: "bg-(--l-blue) text-white group-hover:bg-(--l-blue-deep)",
    circle: "bg-(--l-blue) text-white group-hover:bg-(--l-blue-deep)",
  },
  white: {
    pill: "bg-white text-(--l-ink)",
    circle: "bg-white text-(--l-blue)",
  },
  dark: {
    pill: "bg-(--l-ink) text-white",
    circle: "bg-(--l-ink) text-white",
  },
} as const;

/**
 * The page's call-to-action: a pill with a round arrow button beside it.
 * On hover the arrow turns to point straight ahead.
 */
export function PillLink({
  href,
  children,
  tone = "blue",
  className,
}: {
  href: string;
  children: React.ReactNode;
  tone?: keyof typeof pillTone;
  className?: string;
}) {
  const colors = pillTone[tone];
  const external = href.startsWith("mailto:") || href.startsWith("http");
  const inner = (
    <>
      <span
        className={cn(
          "inline-flex min-h-11 items-center rounded-full px-6 text-[0.95rem] font-semibold transition-colors duration-200",
          colors.pill,
        )}
      >
        {children}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors duration-200",
          colors.circle,
        )}
      >
        <HiArrowUpRight className="h-4 w-4 transition-[rotate] duration-300 group-hover:rotate-45" />
      </span>
    </>
  );
  const classes = cn(
    "group inline-flex items-center gap-1 rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300/60",
    className,
  );

  return external ? (
    <a href={href} className={classes}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={classes}>
      {inner}
    </Link>
  );
}

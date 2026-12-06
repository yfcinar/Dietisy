import { cn } from "@/lib/utils";

// Dietisy yazı logosu: küçük harfli "dietisy" + sonunda küçük bir yaprak (logo çalışması, yön 6).
// `tone="light"` koyu (orman yeşili) zeminler içindir. Boyutu className ile (text-2xl vb.) ver.
export function Logo({ tone = "default", className }: { tone?: "default" | "light"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-start whitespace-nowrap font-display font-bold leading-none tracking-tight",
        tone === "light" ? "text-forest-foreground" : "text-foreground",
        className,
      )}
    >
      dietisy
      <svg
        aria-hidden
        viewBox="0 0 22 14"
        fill="currentColor"
        className={cn("ml-[0.08em] mt-[0.06em] h-[0.42em] w-auto", tone === "light" ? "text-lime" : "text-primary")}
      >
        <path d="M0 14Q6 0 22 0Q20 14 0 14Z" />
      </svg>
    </span>
  );
}

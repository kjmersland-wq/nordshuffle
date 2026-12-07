import { cn } from "@/lib/utils";

/** Dark grainy stand-in for a real photo. Clearly labelled as a placeholder. */
export function PlaceholderImage({ label, className, src, alt }: { label: string; className?: string; src?: string; alt?: string }) {
  if (src) {
    return <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" className={cn("h-full w-full object-cover", className)} />;
  }
  return (
    <div role="img" aria-label={alt ?? label} className={cn("relative h-full w-full overflow-hidden bg-ember", className)}>
      <div className="halftone absolute inset-0 opacity-40" />
      <div className="scratches absolute inset-0" />
      <span className="absolute left-2 top-2 bg-ink/80 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-accent">
        {label}
      </span>
    </div>
  );
}

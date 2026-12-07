import { cn } from "@/lib/utils";

/**
 * Shuffle rhythm motif: the long–short triplet swing (♩ ♪ — 2/3 + 1/3), drawn as bars.
 * Each beat = a tall bar (long) then a short bar, with a gap matching the swing feel.
 */
export function ShuffleBeat({ className, beats = 4, animated = true }: { className?: string; beats?: number; animated?: boolean }) {
  const items = Array.from({ length: beats });
  return (
    <div className={cn("flex h-6 items-end", className)} aria-hidden="true">
      {items.map((_, i) => (
        <div key={i} className="flex items-end gap-[3px] pr-3">
          <span
            className={cn("block h-6 w-[6px] bg-primary", animated && "shuffle-bar")}
            style={{ animationDelay: `${i * 0.6}s` }}
          />
          <span className="block w-2" />
          <span
            className={cn("block h-3 w-[6px] bg-accent", animated && "shuffle-bar")}
            style={{ animationDelay: `${i * 0.6 + 0.4}s` }}
          />
        </div>
      ))}
    </div>
  );
}

export function ShuffleDivider({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-4", className)} aria-hidden="true">
      <span className="h-px flex-1 bg-border" />
      <span className="flex items-center gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="flex items-center gap-1.5">
            <span className="h-2.5 w-5 rounded-full bg-primary" />
            <span className="h-2.5 w-2.5 rounded-full bg-accent" />
          </span>
        ))}
      </span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

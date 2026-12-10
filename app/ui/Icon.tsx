import type { LucideIcon } from "lucide-react";

/** Always beside a word, so screen readers skip it. */
export function Icon({ of: Shape, size = 18 }: { of: LucideIcon; size?: number }) {
  return <Shape size={size} strokeWidth={1.75} aria-hidden style={{ flex: "none", verticalAlign: "-0.2em" }} />;
}

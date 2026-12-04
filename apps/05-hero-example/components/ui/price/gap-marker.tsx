/**
 * Gap marker: the visible stand-in for a value the client's source leaves blank (brief §9).
 * The label is ours, not client copy; data carries null for this, a string for the value.
 * "chip" is a small muted dashed chip; "inline" takes the line's own type and ink.
 */
const VARIANT = {
  chip: "inline-block rounded-sm border border-dashed border-border px-[var(--space-xs)] align-baseline text-[length:var(--text-body-sm)] leading-[var(--leading-nav)] text-[color:var(--text-secondary)]",
  inline:
    "rounded-sm border border-dashed border-current px-[var(--space-2xs)]",
} as const;

export function GapMarker({
  label = "Uppgift saknas",
  variant = "chip",
}: {
  label?: string;
  variant?: keyof typeof VARIANT;
}) {
  return <span className={VARIANT[variant]}>{label}</span>;
}

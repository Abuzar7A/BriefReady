import type { CSSProperties } from "react";

interface ReadinessRingProps {
  value: number;
  size?: "sm" | "md";
  ariaLabel?: string;
}

export function ReadinessRing({
  value,
  size = "md",
  ariaLabel,
}: ReadinessRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const color =
    clamped >= 80
      ? "var(--ok)"
      : clamped >= 40
        ? "var(--warn)"
        : "var(--miss)";

  const outerClass = size === "sm" ? "h-12 w-12" : "h-16 w-16";
  const innerClass = size === "sm" ? "h-9 w-9 text-sm" : "h-[50px] w-[50px] text-[19px]";

  const style = {
    "--p": clamped,
    "--c": color,
  } as CSSProperties;

  return (
    <div
      role="img"
      aria-label={ariaLabel ?? `Intake completeness ${clamped} out of 100`}
      className={`v2-ring grid shrink-0 place-items-center rounded-full ${outerClass}`}
      style={style}
    >
      <span
        className={`grid place-items-center rounded-full bg-background font-bold text-foreground tabular-nums ${innerClass}`}
      >
        {clamped}
      </span>
    </div>
  );
}

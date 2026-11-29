// One chip style for every badge and tag (D4.3): Found in letter / Please verify / On-device / Cloud / urgency /
// letter type / private mode. Same size everywhere; colour roles are fixed and always paired with an icon + text,
// so colour is never the only signal. All pairs are ≥ 8:1 contrast (Tailwind 900 text on 100 backgrounds).

export type ChipTone = "success" | "info" | "warning" | "danger" | "neutral";

export const CHIP_TONE: Record<ChipTone, string> = {
  success: "bg-emerald-100 text-emerald-900", // on-device, found in letter, private mode on
  info: "bg-sky-100 text-sky-900", // cloud
  warning: "bg-amber-100 text-amber-900", // please verify, medium urgency
  danger: "bg-red-100 text-red-900", // high urgency, route mismatch
  neutral: "bg-muted text-foreground", // letter type, low urgency
};

const SIZE = {
  sm: "gap-1 px-2 py-0.5 text-[11px] [&_svg]:size-3",
  md: "gap-1 px-2.5 py-1 text-xs [&_svg]:size-3.5",
} as const;

/** Class string for a chip. Interactive chips (tooltip triggers) also get a visible focus ring. */
export function chipClass(tone: ChipTone, size: keyof typeof SIZE = "md", interactive = false): string {
  const focus = interactive ? " outline-none focus-visible:ring-3 focus-visible:ring-ring/50" : "";
  return `inline-flex shrink-0 items-center rounded-full font-medium whitespace-nowrap ${SIZE[size]} ${CHIP_TONE[tone]}${focus}`;
}

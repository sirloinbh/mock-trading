// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/kpi-card/
// Scales a series into the sparkline's box.
const W = 100;
const H = 28;
const PAD = 2;

/** Points for the values, scaled to the box; a flat series is a middle line. Exported for tests. */
export function sparklinePoints(values: readonly number[]): { x: number; y: number }[] {
  const clean = values.filter((value) => Number.isFinite(value));
  if (clean.length === 0) return [];
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const span = max - min;
  return clean.map((value, index) => ({
    x: clean.length === 1 ? W / 2 : PAD + (index * (W - 2 * PAD)) / (clean.length - 1),
    y: span === 0 ? H / 2 : H - PAD - ((value - min) * (H - 2 * PAD)) / span,
  }));
}

export { H, W };

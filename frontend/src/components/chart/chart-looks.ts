// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/chart/
// How each series or slice looks (#1176, #155, #158): colour, line dash and marker shape, so they stay apart without
// colour vision. Shared by the line, bar and share charts.

export type Look = {
  bar: string;
  line: string;
  fill: string;
  dash?: string | undefined;
  shape: string;
};

// Series differ by colour, line dash and marker shape, so they stay apart without colour vision.
const looks: [Look, ...Look[]] = [
  { bar: 'bg-primary', line: 'stroke-primary', fill: 'fill-primary/20', shape: 'rounded-full' },
  {
    bar: 'bg-success',
    line: 'stroke-success',
    fill: 'fill-success/20',
    dash: '6 4',
    shape: 'rounded-none',
  },
  {
    bar: 'bg-warning',
    line: 'stroke-warning',
    fill: 'fill-warning/20',
    dash: '2 3',
    shape: 'rotate-45 rounded-none',
  },
  {
    bar: 'bg-destructive',
    line: 'stroke-destructive',
    fill: 'fill-destructive/20',
    dash: '10 3 2 3',
    shape: 'rounded-sm',
  },
  {
    bar: 'bg-muted-foreground',
    line: 'stroke-muted-foreground',
    fill: 'fill-muted-foreground/20',
    shape: 'rounded-full',
  },
];
export const lookOf = (index: number) => looks[index % looks.length] ?? looks[0];

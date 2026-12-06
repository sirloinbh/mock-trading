// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/scroll-aids/
export type Edges = { start: boolean; end: boolean };

/** Whether content is hidden before and after the visible part. A 1px slack absorbs fractional scroll positions. */
export function hiddenEdges(scroll: number, client: number, total: number): Edges {
  return { start: scroll > 1, end: scroll + client < total - 1 };
}

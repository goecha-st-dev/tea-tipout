/** Immutable multi-disclosure state helpers shared by expandable workspaces. */
export const toggleDisclosure = (expanded: ReadonlySet<string>, id: string): Set<string> => {
  const next = new Set(expanded);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
};

export const allDisclosuresExpanded = (
  ids: readonly string[], expanded: ReadonlySet<string>,
): boolean => ids.length > 0 && ids.every(id => expanded.has(id));

/** Immutable multi-disclosure state helpers shared by expandable workspaces. */
export const toggleDisclosure = <T extends string>(expanded: ReadonlySet<T>, id: T): Set<T> => {
  const next = new Set(expanded);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
};

export const allDisclosuresExpanded = <T extends string>(
  ids: readonly T[], expanded: ReadonlySet<T>,
): boolean => ids.length > 0 && ids.every(id => expanded.has(id));

export const anyDisclosureExpanded = <T extends string>(ids: readonly T[], expanded: ReadonlySet<T>): boolean =>
  ids.some(id => expanded.has(id));

/** Empty: no actions; collapsed: expand; mixed: both; expanded: collapse. */
export const bulkDisclosureAvailability = <T extends string>(ids: readonly T[], expanded: ReadonlySet<T>) => ({
  canExpand: ids.length > 0 && !allDisclosuresExpanded(ids, expanded),
  canCollapse: anyDisclosureExpanded(ids, expanded),
});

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

/** Combine a parent disclosure group and its nested items for global bulk actions.
 * Hidden child expansions do not count until their parent is visible.
 */
export function nestedDisclosureScope<T extends string, U extends string>(
  ids: readonly T[], expanded: ReadonlySet<T>, parentId: T,
  childIds: readonly U[], expandedChildren: ReadonlySet<U>,
): { ids: string[]; expanded: Set<string> } {
  const sections = ids.map(id => 'section:' + id);
  const children = ids.includes(parentId) ? childIds.map(id => 'child:' + id) : [];
  return {
    ids: [...sections, ...children],
    expanded: new Set([
      ...ids.filter(id => expanded.has(id)).map(id => 'section:' + id),
      ...(ids.includes(parentId) && expanded.has(parentId)
        ? childIds.filter(id => expandedChildren.has(id)).map(id => 'child:' + id)
        : []),
    ]),
  };
}

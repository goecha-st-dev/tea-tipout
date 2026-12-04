/** Adjacent visible categories, without wrapping or inventing hidden tabs. */
export function adjacentCategories<T>(categories: readonly T[], active: T): { previous?: T; next?: T } {
  const index = categories.indexOf(active);
  if (index < 0) return {};
  return { previous: categories[index - 1], next: categories[index + 1] };
}

/** A meaningful viewport contraction, not browser toolbar movement or pinch zoom. */
export function keyboardObscuresViewport(
  baselineHeight: number, visibleHeight: number, scale: number,
  editing: boolean, _wasOpen: boolean,
): boolean {
  return editing && Math.abs(scale - 1) < .05 &&
    baselineHeight - visibleHeight >= 120;
}

/** Minimum scroll correction needed to expose a focused input, in layout viewport coordinates. */
export function focusedFieldScrollDelta(top: number, bottom: number, viewportTop: number, viewportHeight: number, margin = 16): number {
  const upper = viewportTop + margin;
  const lower = viewportTop + viewportHeight - margin;
  if (lower <= upper) return 0;
  if (top < upper) return top - upper;
  if (bottom > lower) return Math.min(bottom - lower, top - upper);
  return 0;
}

/** A meaningful viewport contraction, not browser toolbar movement or pinch zoom. */
export function keyboardObscuresViewport(
  baselineHeight: number, visibleHeight: number, scale: number,
  editing: boolean, _wasOpen: boolean,
): boolean {
  return editing && Math.abs(scale - 1) < .05 &&
    baselineHeight - visibleHeight >= 120;
}

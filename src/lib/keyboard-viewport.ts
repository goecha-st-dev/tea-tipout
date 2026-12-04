/** A meaningful viewport contraction, not browser toolbar movement or pinch zoom. */
export function keyboardObscuresViewport(
  baselineHeight: number, visibleHeight: number, scale: number,
  editing: boolean, wasOpen: boolean,
): boolean {
  return (editing || wasOpen) && Math.abs(scale - 1) < .05 &&
    baselineHeight - visibleHeight >= 120;
}

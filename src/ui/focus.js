/**
 * Safe focus helper that avoids jarring scroll jumps and gracefully handles
 * detached or non-focusable nodes.
 */
export function focusSafely(el) {
  if (!el || typeof el.focus !== 'function') return false;
  try {
    el.focus({ preventScroll: true });
    return true;
  } catch {
    try {
      el.focus();
      return true;
    } catch {
      return false;
    }
  }
}

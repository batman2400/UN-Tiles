/**
 * Reference-counted document body scroll lock manager.
 * Prevents stacked modals/drawers from prematurely unlocking scroll or
 * permanently locking `document.body.style.overflow = "hidden"` when closed
 * out of order.
 */

let lockCount = 0;
let savedOverflow = "";
let savedPaddingRight = "";

export function acquireScrollLock(): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;

  if (lockCount === 0) {
    savedOverflow = document.body.style.overflow;
    savedPaddingRight = document.body.style.paddingRight;

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      const currentPadding = parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    }
    document.body.style.overflow = "hidden";
  }

  lockCount += 1;
}

export function releaseScrollLock(): void {
  if (typeof document === "undefined") return;
  if (lockCount <= 0) {
    lockCount = 0;
    return;
  }

  lockCount -= 1;
  if (lockCount === 0) {
    document.body.style.overflow = savedOverflow;
    document.body.style.paddingRight = savedPaddingRight;
    savedOverflow = "";
    savedPaddingRight = "";
  }
}

export function getScrollLockCount(): number {
  return lockCount;
}

export function resetScrollLockForTest(): void {
  lockCount = 0;
  savedOverflow = "";
  savedPaddingRight = "";
}

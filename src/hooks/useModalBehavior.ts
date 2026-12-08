"use client";

import { useEffect, useRef } from "react";
import { acquireScrollLock, releaseScrollLock } from "@/lib/scrollLock";

/**
 * Locks background document scrolling (ref-counted for stacked modals),
 * binds Escape-to-close while open, and restores focus to the trigger element
 * when closed.
 */
export function useModalBehavior(
  open: boolean,
  onClose: () => void,
  disabled = false
) {
  const onCloseRef = useRef(onClose);
  const disabledRef = useRef(disabled);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    acquireScrollLock();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !disabledRef.current) {
        onCloseRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      releaseScrollLock();
      window.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === "function") {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open]);
}

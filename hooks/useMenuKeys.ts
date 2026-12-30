"use client";

import { useEffect, useRef, type RefObject } from "react";

/* =========================================================
   A menu that hears the keyboard (Chi, 2026-12-29)

   Three opened and said nothing: the library's order, its wheel of cards and
   a conversation's options. The focus stayed on the key behind them, Esc did
   nothing, and a screen reader was never told that anything had opened.

   While one is open the focus is in it, the arrows, Home and End go through
   its items, and Esc closes it; closed, the focus goes back to the key it was
   opened from.

   The focus goes to the menu itself, not to its first item. Safari does not
   focus a key that is tapped, so an item focused by script after a tap wears
   the focus ring, and looks chosen before the finger has gone anywhere (the
   ring on Home learnt this first). The menu needs `tabIndex={-1}`, a name and
   no outline of its own.
   ========================================================= */

const ITEMS = '[role^="menuitem"], [role="option"]';

export default function useMenuKeys(menuRef: RefObject<HTMLElement | null>, open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const menu = menuRef.current;
    if (!open || !menu) return;
    const opener = document.activeElement;
    menu.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close.current();
        return;
      }
      if (!menu.contains(document.activeElement)) return;
      const items = [...menu.querySelectorAll<HTMLElement>(ITEMS)];
      const at = items.indexOf(document.activeElement as HTMLElement);
      const last = items.length - 1;
      const to =
        event.key === "ArrowDown" || event.key === "ArrowRight" ? (at === last ? 0 : at + 1)
        : event.key === "ArrowUp" || event.key === "ArrowLeft" ? (at <= 0 ? last : at - 1)
        : event.key === "Home" ? 0
        : event.key === "End" ? last
        : null;
      if (to === null) return;
      event.preventDefault();
      event.stopPropagation();
      items[to]?.focus();
    };

    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      // Gone with the focus in it, unless what it opened has taken the focus.
      const lost = document.activeElement === document.body || menu.contains(document.activeElement);
      if (lost && opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open, menuRef]);
}

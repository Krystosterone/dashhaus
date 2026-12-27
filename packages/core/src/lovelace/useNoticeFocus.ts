import { useLayoutEffect, useRef } from "react";
import type { FocusEvent } from "react";

/**
 * Where the keyboard goes when a page's recovery row leaves (`useActionStatus`): back to the control it came to the
 * row's buttons from, rather than being dropped on the page. Spread the result on the element round the row's buttons.
 * A pointer never sets it, so a click on Dismiss moves no focus.
 */
export function useNoticeFocus(visible: boolean) {
  const previous = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (visible) return;
    previous.current?.focus();
    previous.current = null;
  }, [visible]);
  return {
    onPointerDown: () => { previous.current = null; },
    onFocus: ({ target, currentTarget, relatedTarget }: FocusEvent<HTMLElement>) => {
      if (relatedTarget instanceof HTMLElement && !currentTarget.contains(relatedTarget)) {
        previous.current = target.matches(":focus-visible") ? relatedTarget : null;
      }
    },
    onBlur: ({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) => {
      // Switching windows blurs the button without moving focus within the page.
      if (!relatedTarget && !currentTarget.ownerDocument.hasFocus()) return;
      if (!(relatedTarget instanceof Node && currentTarget.contains(relatedTarget))) previous.current = null;
    },
  };
}

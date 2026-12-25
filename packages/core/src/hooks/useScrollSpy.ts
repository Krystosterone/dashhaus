import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

/** How far down the viewport a section's top must pass to count as the one being read. */
const READING_LINE = 0.35;
/** Wait for a pause in a smooth jump before checking where it landed. */
const SCROLL_IDLE_MS = 150;

/** Home Assistant can scroll the view outside the card's shadow root. */
function scrollingViews(root: HTMLElement) {
  const views: HTMLElement[] = [];
  let node = root;
  while (true) {
    const tree = node.getRootNode();
    const parent = node.assignedSlot ?? node.parentElement ?? (tree instanceof ShadowRoot ? tree.host : null);
    if (!(parent instanceof HTMLElement) || parent === document.body || parent === document.documentElement) break;
    if (/^(auto|scroll)$/.test(getComputedStyle(parent).overflowY)) views.push(parent);
    node = parent;
  }
  return views;
}

const sectionsIn = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>("[data-section-id]")];
const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Which section of a page is being read, for a nav that marks it, and a way to jump to one. Sections are the
 * elements under `rootRef` with a `data-section-id`; the one in view is the last whose top has passed a line a
 * third of the way down the viewport, the first while the page hasn't scrolled past its top, or the last section once
 * the page is scrolled to its end.
 *
 * Follow the scrolling view itself, so scrolling a nav strip or details sheet cannot change the section.
 * `key` re-reads the sections when the page's content changes.
 */
export function useScrollSpy<T extends HTMLElement>(rootRef: RefObject<T | null>, key?: unknown) {
  const [active, setActive] = useState<string | null>(null);
  const checkJump = useRef<(() => void) | null>(null);
  const destination = useRef<{ target: HTMLElement; landed: boolean } | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    // An overflow container may only start scrolling once its cards arrive or its size changes.
    const views = scrollingViews(root);
    const sources = [...views, document];
    let frame = 0;
    let idle = 0;
    const measure = () => {
      frame = 0;
      const sections = sectionsIn(root);
      if (!sections.length) { setActive(null); return; }
      const view = views.find((v) => v.scrollHeight > v.clientHeight);
      const top = view?.getBoundingClientRect().top ?? 0;
      const height = view?.clientHeight ?? innerHeight;
      const line = top + height * READING_LINE;
      const box = root.getBoundingClientRect();
      const atEnd = box.bottom <= top + height + 2;
      // A short section can share the reading line with the next one. Honour the chosen section
      // while it is aligned at the top, or while the end of the page prevents further scrolling.
      const jump = destination.current;
      if (jump && root.contains(jump.target)) {
        const { target } = jump;
        const y = target.getBoundingClientRect().top - top;
        const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
        if (Math.abs(y - margin) <= 2 || (atEnd && y >= 0 && y < height)) {
          jump.landed = true;
          return;
        }
      }
      destination.current = null;
      let current = sections[0];
      if (box.top < top) {
        if (atEnd) current = sections[sections.length - 1];
        else for (const section of sections) {
          if (section.getBoundingClientRect().top <= line) current = section;
        }
      }
      setActive(current.dataset.sectionId ?? null);
    };
    const schedule = () => {
      if (destination.current && !destination.current.landed) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        clearTimeout(idle);
        idle = window.setTimeout(measure, SCROLL_IDLE_MS);
      } else if (!frame) frame = requestAnimationFrame(measure);
    };
    checkJump.current = schedule;
    for (const source of sources) source.addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    measure();
    return () => {
      checkJump.current = null;
      for (const source of sources) source.removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
      clearTimeout(idle);
      destination.current = null;
    };
  }, [rootRef, key]);

  /** Scroll a section to the top (smoothly, unless motion is reduced) and mark it at once. */
  const jump = useCallback((id: string) => {
    const root = rootRef.current;
    if (!root) return;
    const target = sectionsIn(root).find((section) => section.dataset.sectionId === id);
    if (!target) return;
    setActive(id);
    destination.current = { target, landed: false };
    target.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
    // A second tap on the same section can land without emitting a scroll event.
    checkJump.current?.();
  }, [rootRef]);

  return [active, jump] as const;
}

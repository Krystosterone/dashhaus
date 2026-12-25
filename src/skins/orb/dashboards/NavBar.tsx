import { useLayoutEffect, useRef } from "react";
import "./NavBar.css";

export interface NavBarItem {
  key: string;
  label: string;
  /** A section is a place on this page; a page or a navigate item is a page. */
  kind: "section" | "page" | "navigate";
  /** Where you are: the section being read, or the page on screen. */
  current: boolean;
  /** It leaves this dashboard. */
  leaves?: boolean;
  onSelect: () => void;
}

const IconLeave = () => (
  <svg className="dash-nav-x" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2.5h5.5V8M9.5 2.5 2.5 9.5" /></svg>
);

// Scroll only the strip. scrollIntoView would also interrupt a section jump on the page.
function centerPill(list: HTMLUListElement, pill: HTMLElement) {
  if (list.scrollWidth <= list.clientWidth) return;
  const bar = list.getBoundingClientRect();
  const target = pill.getBoundingClientRect();
  const delta = (target.left + target.right - bar.left - bar.right) / 2;
  if (Math.abs(delta) >= 1) list.scrollBy({ left: delta });
}

/**
 * The page's bottom nav: one raised pill per destination, the current one in the solid accent (the UI language's
 * "chosen"), and a small arrow on a pill that leaves the dashboard. More pills than fit scroll sideways inside the
 * bar, and the current one is kept in view. Put it in `DashboardPage`'s `nav`.
 */
export function NavBar({ label = "Dashboard", items }: { label?: string; items: NavBarItem[] }) {
  const list = useRef<HTMLUListElement>(null);
  const current = items.find((i) => i.current)?.key;

  useLayoutEffect(() => {
    const ul = list.current;
    if (!ul) return;
    // A resize, font load or section change must not scroll a keyboard user away from the next choice.
    const reveal = () => {
      const pill = ul.querySelector<HTMLElement>("button:focus-visible") ?? ul.querySelector<HTMLElement>("[aria-current]");
      if (pill) centerPill(ul, pill);
    };
    reveal();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(reveal);
    observer.observe(ul);
    for (const item of ul.children) observer.observe(item);
    return () => observer.disconnect();
  }, [current, items.length]);

  return (
    <nav className="dash-nav" aria-label={label}>
      <ul className="dash-nav-list" ref={list}>
        {items.map((item) => (
          <li key={item.key}>
            <button
              type="button"
              className="dash-nav-i"
              title={item.label}
              aria-current={item.current ? (item.kind === "section" ? "location" : "page") : undefined}
              onFocus={({ currentTarget }) => {
                if (list.current && currentTarget.matches(":focus-visible")) centerPill(list.current, currentTarget);
              }}
              onClick={item.onSelect}
            >
              <span className="dash-nav-l">{item.label}</span>
              {item.leaves && <><IconLeave /><span className="dash-nav-sr">, another dashboard</span></>}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

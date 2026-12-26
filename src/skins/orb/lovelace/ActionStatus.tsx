import { useLayoutEffect, useRef } from "react";
import { useActionStatus } from "@dashhaus/core/lovelace/skin";
import "./ActionStatus.css";

/** One dashboard-level recovery surface for the latest rejected Home Assistant action. */
export function ActionStatus() {
  const status = useActionStatus();
  const previous = useRef<HTMLElement | null>(null);
  const visible = status != null;
  useLayoutEffect(() => {
    if (visible) return;
    previous.current?.focus();
    previous.current = null;
  }, [visible]);
  if (!status) return null;
  const { title, detail, canRetry, retrying } = status;

  return (
    <div className="ha-action-dock">
      <div className="ha-action">
        <span className="ha-action-i" aria-hidden="true">
          <svg viewBox="0 0 18 18"><path d="M9 2.25 16 15H2L9 2.25Z" /><path d="M9 6.5v4M9 13h.01" /></svg>
        </span>
        <span className="ha-action-copy" role="alert" aria-label="Home Assistant action failed">
          <span className="hd-sr">{`${title}. ${detail}`}</span>
          <strong aria-hidden="true">{title}</strong>
          <span aria-hidden="true">{detail}</span>
        </span>
        <span
          className="ha-action-buttons"
          onPointerDown={() => { previous.current = null; }}
          onFocus={({ target, currentTarget, relatedTarget }) => {
            if (relatedTarget instanceof HTMLElement && !currentTarget.contains(relatedTarget)) {
              previous.current = target.matches(":focus-visible") ? relatedTarget : null;
            }
          }}
          onBlur={({ currentTarget, relatedTarget }) => {
            // Switching windows blurs the button without moving focus within the page.
            if (!relatedTarget && !currentTarget.ownerDocument.hasFocus()) return;
            if (!(relatedTarget instanceof Node && currentTarget.contains(relatedTarget))) previous.current = null;
          }}
        >
          {canRetry && (
            // Keep keyboard focus here if Home Assistant rejects the retry too.
            <button
              type="button" className="hd-btn ha-action-b"
              aria-disabled={retrying || undefined} onClick={retrying ? undefined : status.retry}
            >
              {retrying ? "Retrying…" : "Retry"}
            </button>
          )}
          <button type="button" className="hd-btn ha-action-b" onClick={status.dismiss}>Dismiss</button>
        </span>
      </div>
    </div>
  );
}

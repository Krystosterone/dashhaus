import { useNoticeFocus } from "@dashhaus/core/lovelace";
import { useActionStatus } from "@dashhaus/core/lovelace/skin";
import "./ActionStatus.css";

/** One dashboard-level recovery surface for the latest rejected Home Assistant action. */
export function ActionStatus() {
  const status = useActionStatus();
  const focus = useNoticeFocus(status != null);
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
        <span className="ha-action-buttons" {...focus}>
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

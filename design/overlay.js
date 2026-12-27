/* Overlays live inside a story. Measure its own document even when the board scrolls. */
export function overlay(doc, layer, selector) {
  doc.querySelector("#design-guides")?.remove();
  if (!layer) return;
  const view = doc.defaultView;
  const host = doc.createElement("div");
  host.id = "design-guides";
  host.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:2147483646";
  host.setAttribute("aria-hidden","true");
  const modal = doc.querySelector("dialog[open]");
  const parent = modal ?? doc.body;
  const origin = modal?.getBoundingClientRect();
  const x = origin ? modal.scrollLeft - origin.x - modal.clientLeft : view.scrollX;
  const y = origin ? modal.scrollTop - origin.y - modal.clientTop : view.scrollY;
  const pen = doc.createElement("canvas").getContext("2d");
  const text = new Map();
  const guides = {
    pattern: selector, targets: 'button,input,[role=button],[role=slider],a',
    axes: ".hd-name,.hd-area,.hd-warning,.hd-slot,.hd-btn,.fd-name,.fd-screen,.fd-key",
    space: ".hd,.hd-slot,.fd-module,.fd-screen,dialog[open],[role=dialog]",
    surfaces: ".hd,.hd-btn,.hd-groove,.fd-module,.fd-key,.fd-screen",
    attention: "[data-level],.hd-num,.hd-warn,.fd-read,.fd-notice",
    base: "span,p,h2,h3,button,strong,b,div", type: "span,p,h2,h3,button,strong,b,div", repeat: "span,p,h2,h3,button,strong,b,div",
  };
  for (const el of doc.querySelectorAll(guides[layer] || ".hd,.fd-module")) {
    if (modal && !modal.contains(el)) continue;
    if (el.closest("#storybook-docs,[hidden]")) continue;
    const css = view.getComputedStyle(el);
    let r = el.getBoundingClientRect();
    if (layer === "targets") {
      // The title button stretches over its containing block. Its DOM box is only the printed name.
      const pseudo = view.getComputedStyle(el, "::after");
      if (pseudo.position === "absolute" && pseudo.content !== "none") {
        const node = css.position !== "static" ? el : el.offsetParent;
        if (node && Number.isFinite(parseFloat(pseudo.left)) && Number.isFinite(parseFloat(pseudo.top))) {
          const ref = node.getBoundingClientRect();
          r = new view.DOMRect(ref.x + node.clientLeft + parseFloat(pseudo.left),
            ref.y + node.clientTop + parseFloat(pseudo.top), parseFloat(pseudo.width), parseFloat(pseudo.height));
        }
      }
    }
    if (!r.width || !r.height || css.visibility === "hidden") continue;
    let label = "";
    const box = doc.createElement("div");
    const { width, height } = r;
    box.style.cssText = "position:absolute;box-sizing:border-box;outline:1px solid #10baa6;left:" + (r.x + x) + "px;top:" + (r.y + y) + "px;width:" + width + "px;height:" + height + "px";
    if (layer === "type" || layer === "repeat" || layer === "base") {
      const value = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join("").trim();
      if (!value) continue;
      if (layer === "base") {
        const range = doc.createRange();
        range.selectNodeContents([...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()));
        pen.font = css.fontWeight + " " + css.fontSize + " " + css.fontFamily;
        const at = range.getBoundingClientRect();
        box.style.top = at.top + y + pen.measureText(value).fontBoundingBoxAscent + "px";
        box.style.height = "0";
        box.style.outlineWidth = "0.5px";
      } else if (layer === "repeat") {
        if (!text.has(value)) { text.set(value, box); continue; }
        host.append(text.get(value));
      } else label = css.fontSize + " / " + css.fontWeight;
    }
    if (layer === "axes") box.style.background = "linear-gradient(#ff6a89,#ff6a89) center/100% 1px no-repeat,linear-gradient(#ff6a89,#ff6a89) left/1px 100% no-repeat";
    if (layer === "targets") label = Math.round(width) + " × " + Math.round(height);
    if (layer === "space") {
      label = css.padding;
      box.style.border = "solid #10baa638";
      box.style.borderWidth = css.padding;
    }
    if (layer === "surfaces") label = css.boxShadow === "none" ? "flat" : css.boxShadow.includes("inset") ? "inset" : "raised";
    if (layer === "attention") label = el.dataset.level || css.fontSize;
    if (label) {
      const tag = doc.createElement("span");
      tag.style.cssText = "position:absolute;bottom:100%;left:0;background:#05372e;color:white;font:10px/14px monospace;white-space:nowrap;padding:0 3px";
      tag.textContent = label;
      box.append(tag);
    }
    host.append(box);
  }
  parent.append(host);
}

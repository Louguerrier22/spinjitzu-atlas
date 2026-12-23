export type Child = Node | string | number | null | undefined | false;

export interface ElementOptions {
  class?: string;
  style?: Record<string, string | number>;
  data?: Record<string, string>;
  on?: Partial<{ [K in keyof HTMLElementEventMap]: (event: HTMLElementEventMap[K]) => void }>;
  [attribute: string]: unknown;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function applyOptions(el: Element & ElementCSSInlineStyle, options: ElementOptions): void {
  const { class: className, style, data, on, ...rest } = options;
  if (className) el.setAttribute("class", className);
  for (const [key, value] of Object.entries(style ?? {})) el.style.setProperty(key, String(value));
  for (const [key, value] of Object.entries(data ?? {})) el.setAttribute(`data-${key}`, value);
  for (const [type, handler] of Object.entries(on ?? {})) {
    el.addEventListener(type, handler as EventListener);
  }
  for (const [name, value] of Object.entries(rest)) {
    if (value === undefined || value === null) continue;
    if (name in el && typeof value !== "string") Reflect.set(el, name, value);
    else if (name === "value") Reflect.set(el, name, value);
    else el.setAttribute(name, String(value));
  }
}

function toNodes(children: Child[]): (Node | string)[] {
  return children
    .filter((c): c is Node | string | number => c !== null && c !== undefined && c !== false)
    .map((c) => (typeof c === "number" ? String(c) : c));
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options: ElementOptions = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  applyOptions(el, options);
  el.append(...toNodes(children));
  return el;
}

export function svg(tag: string, options: ElementOptions = {}, ...children: Child[]): SVGElement {
  const el = document.createElementNS(SVG_NS, tag) as SVGElement;
  for (const [name, value] of Object.entries(options)) {
    if (value !== undefined && value !== null) el.setAttribute(name, String(value));
  }
  el.append(...toNodes(children));
  return el;
}

const FOCUS_MEMORY_MS = 2000;
let lostFocus: { tag: string; key: string; at: number } | null = null;

const focusName = (el: Element) => el.getAttribute("aria-label") || el.id || el.textContent || "";

function restoreFocus(host: Element): void {
  if (!lostFocus || document.activeElement !== document.body) return;
  if (performance.now() - lostFocus.at > FOCUS_MEMORY_MS) return;
  const { tag, key } = lostFocus;
  const match = [...host.querySelectorAll<HTMLElement>(tag)].find((el) => focusName(el) === key);
  match?.focus({ preventScroll: true });
  if (match) lostFocus = null;
}

export function fill(host: Element, ...children: Child[]): void {
  const active = document.activeElement;
  if (active && active !== host && host.contains(active)) {
    lostFocus = { tag: active.localName, key: focusName(active), at: performance.now() };
  }
  host.replaceChildren(...toNodes(children));
  restoreFocus(host);
}

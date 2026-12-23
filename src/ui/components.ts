import { portraitOf, seasonBackdrop } from "../assets";
import { icon, type IconName } from "../icons";
import type { Character, Collection } from "../types";
import { h, type Child } from "./dom";
import { attempt, prefersCalm } from "./feedback";

export type Tone = "gold" | "red" | "blue" | "green" | "purple" | "plain";

interface ButtonOptions {
  label: string;
  icon?: IconName;
  tone?: Tone;
  small?: boolean;
  grow?: boolean;
  pressed?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  busyLabel?: string;
  liveException?: string;
  onClick: (event: MouseEvent) => unknown;
}

export function button(options: ButtonOptions): HTMLButtonElement {
  const label = h("span", {}, options.label);
  const el = h(
    "button",
    {
      type: "button",
      class: `btn btn-${options.tone ?? "plain"}${options.small ? " btn-small" : ""}${options.grow ? " btn-grow" : ""}`,
      "aria-label": options.ariaLabel,
      "aria-pressed": options.pressed === undefined ? undefined : String(options.pressed),
      "data-live-exception": options.liveException,
      disabled: options.disabled ?? false,
      on: {
        click: async (event) => {
          if (el.getAttribute("aria-busy") === "true") return;
          const result = options.onClick(event);
          if (!(result instanceof Promise)) return;
          el.setAttribute("aria-busy", "true");
          if (options.busyLabel) label.textContent = options.busyLabel;
          await attempt(() => result);
          el.removeAttribute("aria-busy");
          label.textContent = options.label;
        },
      },
    },
    options.icon && icon(options.icon),
    label,
  );
  return el;
}

export function iconButton(name: IconName, label: string, onClick: () => unknown): HTMLButtonElement {
  return h(
    "button",
    { type: "button", class: "icon-btn", "aria-label": label, title: label, on: { click: () => attempt(onClick) } },
    icon(name),
  );
}

export function pill(text: string, tone: Tone = "gold"): HTMLElement {
  return h("span", { class: `pill pill-${tone}` }, text);
}

export function percent(done: number, total: number): number {
  return total > 0 ? Math.round((done / total) * 100) : 0;
}

export function progressBar(done: number, total: number, label: string): HTMLElement {
  const value = percent(done, total);
  return h(
    "div",
    {
      class: `progress${value === 100 ? " is-done" : ""}`,
      role: "progressbar",
      "aria-label": label,
      "aria-valuemin": "0",
      "aria-valuemax": "100",
      "aria-valuenow": String(value),
    },
    h("span", { style: { "--progress": value / 100 } }),
  );
}

export function isComplete(col: Collection): boolean {
  return col.total_episodes > 0 && col.watched_episodes >= col.total_episodes;
}

export function panel(title: string | null, options: { class?: string; action?: Child }, ...children: Child[]): HTMLElement {
  return h(
    "section",
    { class: `panel ${options.class ?? ""}` },
    title && h("div", { class: "row-between" }, h("h2", { class: "heading" }, title), options.action),
    ...children,
  );
}

export function meta(...children: Child[]): HTMLElement {
  return h("p", { class: "meta" }, ...children);
}

export function actions(...children: Child[]): HTMLElement {
  return h("div", { class: "actions" }, ...children);
}

export function field(id: string, label: string, control: HTMLElement): HTMLElement {
  control.id = id;
  return h("div", { class: "field" }, h("label", { for: id }, label), control);
}

export function textInput(options: Parameters<typeof h>[1]): HTMLInputElement {
  return h("input", { type: "text", class: "input", ...options });
}

export function searchInput(label: string, value: string, onSearch: (text: string) => void): HTMLInputElement {
  let timer = 0;
  const input = h("input", {
    type: "search",
    class: "input input-search",
    placeholder: label,
    "aria-label": label,
    value,
    on: {
      input: () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => onSearch(input.value), 160);
      },
    },
  });
  return input;
}

export function select(
  label: string,
  options: readonly (readonly [value: string, label: string])[],
  value: string,
  onChange: (value: string) => void,
): HTMLSelectElement {
  const el = h(
    "select",
    { class: "input", "aria-label": label, on: { change: () => onChange(el.value) } },
    ...options.map(([v, text]) => h("option", { value: v }, text)),
  );
  el.value = value;
  return el;
}

export function toggleRow(label: string, checked: boolean, onChange: (checked: boolean) => void): HTMLElement {
  const input = h("input", {
    type: "checkbox",
    class: "switch",
    checked,
    on: { change: () => onChange(input.checked) },
  });
  return h("label", { class: "setting-row" }, h("span", {}, label), input);
}

export interface Segment<T extends string> {
  id: T;
  label: string;
  icon?: IconName;
}

export function segmented<T extends string>(
  label: string,
  segments: readonly Segment<T>[],
  active: T,
  onChange: (id: T) => void,
): HTMLElement {
  const buttons = segments.map((s) =>
    h(
      "button",
      {
        type: "button",
        "aria-pressed": String(s.id === active),
        on: {
          click: () => {
            buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(segments[i].id === s.id)));
            onChange(s.id);
          },
        },
      },
      s.icon && icon(s.icon, 16),
      h("span", {}, s.label),
    ),
  );
  return h("div", { class: "segmented", role: "group", "aria-label": label }, ...buttons);
}

export function portrait(character: Pick<Character, "id" | "name">, size: "s" | "m" | "fill" = "m"): HTMLImageElement {
  return h("img", {
    class: `portrait portrait-${size}`,
    src: portraitOf(character.id),
    alt: "",
    loading: "lazy",
    decoding: "async",
  });
}

export function seasonArt(col: Pick<Collection, "id" | "era_id">, className = "art"): HTMLImageElement {
  return h("img", {
    class: className,
    src: seasonBackdrop(col.id, col.era_id),
    alt: "",
    loading: "lazy",
    decoding: "async",
  });
}

export function listRow(media: Child, title: string, detail: Child, ...trailing: Child[]): HTMLElement {
  return h(
    "div",
    { class: "list-row" },
    media,
    h("div", { class: "list-row-text" }, h("strong", {}, title), h("span", { class: "meta" }, detail)),
    ...trailing,
  );
}

export function inspector(title: string, ...children: Child[]): HTMLElement {
  return h(
    "aside",
    { class: "inspector", "aria-live": "polite" },
    h("h2", { class: "inspector-title" }, title),
    h("div", { class: "inspector-body" }, ...children),
  );
}

export function revealInspector(host: Element): void {
  if (!window.matchMedia("(max-width: 819px)").matches) return;
  host.querySelector(".inspector")?.scrollIntoView({ behavior: prefersCalm() ? "auto" : "smooth", block: "start" });
}

export function staggered(el: HTMLElement, index: number): HTMLElement {
  el.style.setProperty("--i", String(Math.min(index, 11)));
  return el;
}

export function emptyState(message: string, action?: Child): HTMLElement {
  return h("div", { class: "panel empty" }, h("p", {}, message), action);
}

export function skeletonGrid(className: string, count: number): HTMLElement {
  return h(
    "div",
    { class: className, "aria-busy": "true" },
    ...Array.from({ length: count }, () => h("div", { class: "skeleton" })),
  );
}

export interface DialogShell {
  dialog: HTMLDialogElement;
  body: HTMLElement;
  setTitle: (title: string, badge?: string) => void;
  open: () => void;
  close: () => void;
}

export function createDialog(id: string, options: { tone?: "red" | "blue"; actions?: Child[] } = {}): DialogShell {
  const badge = h("span", { class: "pill pill-gold" });
  const heading = h("h2", { id: `${id}-title`, class: "dialog-title", tabindex: "-1" });
  const body = h("div", { class: "dialog-body" });
  const close = () => dialog.open && dialog.close();
  const dialog = h(
    "dialog",
    { id, class: "dialog", "aria-labelledby": `${id}-title` },
    h(
      "div",
      { class: "dialog-shell" },
      h(
        "header",
        { class: `dialog-bar dialog-bar-${options.tone ?? "blue"}` },
        h("div", { class: "dialog-heading" }, badge, heading),
        h("div", { class: "actions" }, ...(options.actions ?? []), iconButton("close", "Close", close)),
      ),
      body,
    ),
  );
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  document.body.append(dialog);
  return {
    dialog,
    body,
    close,
    setTitle: (title, badgeText = "") => {
      heading.textContent = title;
      badge.textContent = badgeText;
      badge.hidden = !badgeText;
    },
    open: () => {
      if (!dialog.open) dialog.showModal();
      else if (!dialog.contains(document.activeElement)) heading.focus();
      dialog.querySelector(".dialog-shell")?.scrollTo(0, 0);
    },
  };
}

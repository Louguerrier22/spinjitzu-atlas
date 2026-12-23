import { icon } from "../icons";
import { h } from "./dom";

const TOAST_MS = 4500;
const ERROR_TOAST_MS = 9000;
const ENTRANCE_MS = 1000;
const STUD_COLORS = ["--gold", "--red", "--blue", "--green", "--purple"];

let toast: HTMLElement | null = null;
let toastTimer = 0;
const entrances = new WeakMap<HTMLElement, number>();

export function prefersCalm(): boolean {
  return (
    document.body.classList.contains("reduced-motion") ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function notify(message: string, isError = false): void {
  dismissToast();
  toast = h(
    "div",
    { class: `toast ${isError ? "is-error" : ""}`, role: isError ? "alert" : "status" },
    h("span", {}, message),
    h(
      "button",
      { type: "button", class: "icon-btn", "aria-label": "Dismiss message", on: { click: dismissToast } },
      icon("close", 16),
    ),
  );
  (document.querySelector("dialog[open]") ?? document.body).append(toast);
  toastTimer = window.setTimeout(dismissToast, isError ? ERROR_TOAST_MS : TOAST_MS);
}

export function dismissToast(): void {
  window.clearTimeout(toastTimer);
  toast?.remove();
  toast = null;
}

export function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function attempt(work: () => unknown, context = ""): Promise<boolean> {
  try {
    await work();
    return true;
  } catch (error) {
    notify(`${context}${context ? ": " : ""}${describeError(error)}`, true);
    return false;
  }
}

export function burstStuds(origin: Element): void {
  if (prefersCalm()) return;
  const box = origin.getBoundingClientRect();
  const host = document.querySelector("dialog[open]") ?? document.body;
  STUD_COLORS.concat(STUD_COLORS).forEach((color, i, all) => {
    const angle = (i / all.length) * Math.PI * 2;
    const reach = 46 + (i % 3) * 14;
    const stud = h("span", {
      class: "stud",
      "aria-hidden": "true",
      style: {
        left: `${box.left + box.width / 2}px`,
        top: `${box.top + box.height / 2}px`,
        background: `var(${color})`,
      },
    });
    host.append(stud);
    const x = Math.cos(angle) * reach;
    const y = Math.sin(angle) * reach;
    stud.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.4)", opacity: 1 },
        { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y - 18}px)) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${x * 1.15}px), calc(-50% + ${y + 26}px)) scale(0.7)`, opacity: 0 },
      ],
      { duration: 620, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    ).onfinish = () => stud.remove();
  });
}

export function endEntrance(host: HTMLElement): void {
  window.clearTimeout(entrances.get(host));
  host.classList.remove("is-entering");
}

export function playEntrance(host: HTMLElement): void {
  endEntrance(host);
  void host.offsetWidth;
  host.classList.add("is-entering");
  entrances.set(host, window.setTimeout(() => endEntrance(host), ENTRANCE_MS));
}

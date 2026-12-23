import { platformMark, platformOf } from "../platforms";
import { IN_APP, SERVICE_CHOICES, togglePreferred } from "../services";
import { meta } from "../ui/components";
import { fill, h } from "../ui/dom";

export function servicePicker(selected: string[], onChange: (selected: string[]) => void): HTMLElement {
  const host = h("div", { class: "services", role: "group", "aria-label": "Your streaming services" });
  let preferred = selected;

  const draw = () =>
    fill(
      host,
      ...SERVICE_CHOICES.map((key) => {
        const place = preferred.indexOf(key);
        return h(
          "button",
          {
            type: "button",
            class: "chip service",
            "aria-pressed": String(place >= 0),
            "aria-label": platformOf(key).name,
            on: {
              click: () => {
                preferred = togglePreferred(preferred, key);
                draw();
                onChange(preferred);
              },
            },
          },
          platformMark(key),
          h("strong", {}, platformOf(key).name),
          place >= 0 && h("span", { class: "service-place" }, place + 1),
        );
      }),
      h(
        "span",
        { class: "chip service is-fixed" },
        platformMark(IN_APP),
        h("strong", {}, platformOf(IN_APP).name),
        h("span", { class: "meta" }, preferred.length > 0 ? "backup" : "plays here"),
      ),
    );

  draw();
  return h(
    "div",
    { class: "stack" },
    host,
    meta(
      "Tap the services you have, favourite first. They open in your browser, where you are already signed in. The app never asks for a password.",
    ),
  );
}

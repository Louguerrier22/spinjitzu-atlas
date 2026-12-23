import { api } from "../api";
import type { App } from "../app";
import { formatDate, formatDuration } from "../format";
import { icon } from "../icons";
import { platformOf } from "../platforms";
import type { EpisodeDetail, StreamLink } from "../types";
import { actions, button, field, meta, panel, pill, portrait, textInput } from "../ui/components";
import { h } from "../ui/dom";
import { notify } from "../ui/feedback";
import { openStream, toggleWatched } from "../views/episodeCard";

export interface DetailHandlers {
  close: () => void;
  next: () => void;
  reload: () => Promise<void>;
}

export function streamButton(link: StreamLink): HTMLElement {
  const { color, ink } = platformOf(link.key);
  return h(
    "div",
    { class: "stream" },
    h(
      "button",
      {
        type: "button",
        class: "stream-btn",
        style: { "--brand": color, "--brand-ink": ink },
        on: { click: () => openStream(link).catch((e) => notify(String(e), true)) },
      },
      h("span", {}, `Watch on ${link.provider}`),
      icon("external"),
    ),
    link.note && meta(link.note),
  );
}

export function episodeDetails(app: App, detail: EpisodeDetail, handlers: DetailHandlers): HTMLElement[] {
  const ep = detail.episode;
  const localFile = textInput({
    placeholder: "Path inside Videos, Documents or Downloads",
    value: ep.local_file_path ?? "",
  });
  const saveLocalFile = async () => {
    const path = localFile.value.trim() || null;
    await api.setLocalFilePath(ep.id, path);
    await app.refresh();
    await handlers.reload();
    notify(path ? "Your video file is linked." : "Video file removed.");
  };
  const inApp = ep.primary_youtube_id !== null;
  const alsoOn = inApp || ep.local_file_path ? detail.official_links : [];

  return [
    h(
      "div",
      { class: "row-between" },
      meta(
        `Story #${ep.chronological_order} · Release #${ep.release_order} · ${formatDate(ep.release_date)} · ${formatDuration(ep.duration_sec)}`,
      ),
      actions(
        !inApp &&
          detail.prev_episode_id &&
          button({ label: "Previous", icon: "back", onClick: () => app.openEpisode(detail.prev_episode_id!) }),
        button({
          label: ep.watched ? "Watched" : "Mark watched",
          icon: "check",
          tone: ep.watched ? "green" : "plain",
          pressed: ep.watched,
          onClick: async (event) => {
            await toggleWatched(app, ep, event.currentTarget as Element);
            await handlers.reload();
          },
        }),
        !inApp &&
          detail.next_episode_id &&
          button({ label: "Next episode", icon: "forward", tone: "gold", onClick: handlers.next }),
      ),
    ),
    h(
      "div",
      { class: "columns" },
      h(
        "div",
        { class: "stack-lg" },
        h("p", { class: "lede" }, ep.synopsis),
        alsoOn.length > 0 && panel("Also on", {}, h("div", { class: "streams" }, ...alsoOn.map(streamButton))),
        detail.connections.length > 0 &&
          panel(
            "Connected stories",
            {},
            ...detail.connections.map((c) =>
              h(
                "div",
                { class: "connection" },
                button({
                  label: c.target_collection_title,
                  small: true,
                  onClick: () => {
                    handlers.close();
                    app.openCollection(c.target_collection_id);
                  },
                }),
                meta(c.summary),
              ),
            ),
          ),
        h(
          "details",
          { class: "panel" },
          h("summary", {}, "Links and offline file"),
          button({
            label: "Edit episode links",
            icon: "link",
            onClick: () => {
              handlers.close();
              return app.editLinks(ep.id);
            },
          }),
          field("local-file", "Play your own video file", localFile),
          button({ label: "Save file", onClick: saveLocalFile }),
        ),
      ),
      detail.cast.length > 0 &&
        panel(
          "In this story",
          {},
          h(
            "div",
            { class: "cast" },
            ...detail.cast.map(({ character: ch, role }) =>
              h(
                "button",
                { type: "button", class: "chip chip-wide", on: { click: () => app.openCharacter(ch.id) } },
                portrait(ch, "s"),
                h("span", {}, h("strong", {}, ch.name), h("span", { class: "meta" }, `Voice: ${ch.voice_actor}`)),
                role === "Antagonist" && pill("Villain", "red"),
              ),
            ),
          ),
        ),
    ),
  ];
}

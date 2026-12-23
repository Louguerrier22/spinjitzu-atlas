import { api } from "../api";
import type { App } from "../app";
import { episodeCover } from "../covers";
import { formatDuration, isPlayable, shortSeasonTitle } from "../format";
import { platformMarks, platformOf } from "../platforms";
import type { EpisodeCard, StreamLink } from "../types";
import { button, iconButton, listRow, pill } from "../ui/components";
import { h } from "../ui/dom";
import { attempt, burstStuds } from "../ui/feedback";
import { spinFrom } from "../ui/spinjitzu";

export async function openStream(link: StreamLink): Promise<void> {
  await api.openOfficialSource(link.url);
}

async function openFirstStream(app: App, ep: EpisodeCard): Promise<void> {
  const detail = await api.getEpisodeDetail(ep.id, app.query.order_mode);
  const [link] = detail.official_links;
  if (link) await openStream(link);
  else await app.openEpisode(ep.id);
}

export async function toggleWatched(app: App, ep: EpisodeCard, origin: Element): Promise<void> {
  if (!ep.watched) {
    burstStuds(origin);
    spinFrom(origin);
  }
  await api.setWatched(ep.id, !ep.watched);
  await app.refresh();
}

export function watchButton(app: App, ep: EpisodeCard, small = false): HTMLButtonElement {
  if (!isPlayable(ep) && ep.platforms.length > 0) {
    const { name } = platformOf(ep.platforms[0]);
    return button({
      label: `Watch on ${name}`,
      icon: "external",
      tone: "blue",
      small,
      grow: true,
      ariaLabel: `Watch ${ep.title} on ${name}, opens your browser`,
      onClick: () => openFirstStream(app, ep),
    });
  }
  const resume = ep.position_sec > 0 && !ep.watched;
  return button({
    label: resume ? `Resume ${formatDuration(ep.position_sec)}` : isPlayable(ep) ? "Play" : "How to watch",
    icon: "play",
    tone: "gold",
    small,
    grow: true,
    ariaLabel: `${resume ? "Resume" : "Play"} ${ep.title}`,
    onClick: () => app.openEpisode(ep.id),
  });
}

export function episodeTile(app: App, ep: EpisodeCard): HTMLElement {
  const watched = h(
    "button",
    {
      type: "button",
      class: "check-btn",
      "aria-pressed": String(ep.watched),
      "aria-label": `${ep.title} watched`,
      title: ep.watched ? "Mark as not watched" : "Mark as watched",
      on: { click: () => attempt(() => toggleWatched(app, ep, watched)) },
    },
    iconCheck(),
  );
  return h(
    "article",
    { class: `episode-tile${ep.watched ? " is-watched" : ""}` },
    h(
      "button",
      {
        type: "button",
        class: "cover-btn",
        "aria-label": `Open ${ep.title}`,
        on: { click: () => app.openEpisode(ep.id) },
      },
      episodeCover(ep),
    ),
    h(
      "div",
      { class: "episode-tile-body" },
      h("h3", { class: "tile-title" }, ep.title),
      h(
        "div",
        { class: "tile-meta" },
        h("span", { class: "meta" }, shortSeasonTitle(ep.collection_title)),
        platformMarks(ep.platforms),
      ),
      ep.links_edited && pill("Your links", "purple"),
      h(
        "div",
        { class: "tile-actions" },
        watchButton(app, ep),
        watched,
        iconButton("edit", `Edit links for ${ep.title}`, () => app.editLinks(ep.id)),
      ),
    ),
  );
}

function iconCheck(): Node {
  return h("span", { class: "check-mark", "aria-hidden": "true" });
}

export function episodeRow(app: App, ep: EpisodeCard): HTMLElement {
  return listRow(
    h("span", { class: "row-cover" }, episodeCover(ep)),
    ep.title,
    `${ep.code} · ${shortSeasonTitle(ep.collection_title)}`,
    h("div", { class: "row-watch" }, platformMarks(ep.platforms), watchButton(app, ep, true)),
  );
}

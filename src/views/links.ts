import { api } from "../api";
import { seasonQuery, type App } from "../app";
import { formatDate, formatDuration, parseTimestamp } from "../format";
import { platformMarks } from "../platforms";
import type { EpisodeCard, EpisodeDetail, StreamLink, VideoSource } from "../types";
import {
  actions,
  button,
  createDialog,
  emptyState,
  field,
  iconButton,
  listRow,
  meta,
  panel,
  pill,
  searchInput,
  select,
  textInput,
} from "../ui/components";
import { fill, h } from "../ui/dom";
import { describeError, notify } from "../ui/feedback";

const PAGE_SIZE = 10;
const FILTERS = [
  ["all", "All episodes"],
  ["edited", "Changed by you"],
  ["broken", "Not working"],
  ["unavailable", "Not playable in the app"],
] as const;

export interface LinkDraft {
  video: string;
  start: string;
  end: string;
  streams: { url: string; note: string }[];
}

export function videoUrl(source: Pick<VideoSource, "youtube_id">): string {
  return `https://www.youtube.com/watch?v=${source.youtube_id}`;
}

const isPersonal = (source: VideoSource) => source.id.startsWith("user-");

export function editableSource(sources: VideoSource[]): VideoSource | undefined {
  return sources.find(isPersonal) ?? sources.find((s) => s.status === "available");
}

export function draftOf(source: VideoSource | undefined, links: StreamLink[]): LinkDraft {
  return {
    video: source ? videoUrl(source) : "",
    start: source && (source.end_sec || source.start_sec) ? formatDuration(source.start_sec) : "",
    end: source?.end_sec ? formatDuration(source.end_sec) : "",
    streams: links.map((l) => ({ url: l.url, note: l.note ?? "" })),
  };
}

export function toLinksInput(draft: LinkDraft, shown: LinkDraft, isOwnVideo: boolean) {
  const untouched = !isOwnVideo && (["video", "start", "end"] as const).every((k) => draft[k].trim() === shown[k]);
  const custom = draft.video.trim() !== "" && !untouched;
  return {
    youtube: custom ? draft.video.trim() : null,
    start_sec: custom ? parseTimestamp(draft.start) : null,
    end_sec: custom ? parseTimestamp(draft.end) : null,
    streams: draft.streams
      .filter((s) => s.url.trim())
      .map((s) => ({ url: s.url.trim(), note: s.note.trim() || null })),
  };
}

export function createLinkLibrary(app: App) {
  const shell = createDialog("links-dialog");
  const query = { ...seasonQuery("all"), page_size: PAGE_SIZE };
  let returnToList = false;
  let hasUnsavedEdits = () => false;
  let warned = false;

  shell.dialog.addEventListener("cancel", (event) => {
    if (!hasUnsavedEdits() || warned) return;
    event.preventDefault();
    warned = true;
    notify("You have unsaved links. Press Escape again to leave without saving.");
  });

  async function showList(): Promise<void> {
    returnToList = true;
    hasUnsavedEdits = () => false;
    const list = h("div", { class: "stack" });
    let request = 0;

    const load = async () => {
      const current = ++request;
      const page = await api.queryEpisodes(query);
      if (current !== request) return;
      if (page.items.length === 0 && query.page > 1) {
        query.page = page.total_pages;
        await load();
        return;
      }
      const go = (step: number) => async () => {
        query.page += step;
        await load();
      };
      fill(
        list,
        ...(page.items.length > 0 ? page.items.map(row) : [emptyState("No episodes here.")]),
        page.total_pages > 1 &&
          h(
            "nav",
            { class: "pager", "aria-label": "Link pages" },
            button({ label: "Previous", icon: "back", disabled: page.page <= 1, onClick: go(-1) }),
            meta(`Page ${page.page} of ${page.total_pages}`),
            button({ label: "Next", icon: "forward", disabled: page.page >= page.total_pages, onClick: go(1) }),
          ),
      );
    };
    const filter = (change: Partial<typeof query>) => {
      Object.assign(query, change, { page: 1 });
      load().catch((e) => notify(String(e), true));
    };

    const { catalog_updated_at: updated, edited_links: edited } = app.dashboard;
    shell.setTitle("Link library");
    fill(
      shell.body,
      h("p", {}, "Every episode and where it plays. Change any link: your version stays, even when the built-in list updates."),
      h(
        "div",
        { class: "toolbar-row" },
        searchInput("Search episodes", query.search ?? "", (search) => filter({ search })),
        select("Show", FILTERS, query.watched_filter ?? "all", (watched_filter) => filter({ watched_filter })),
      ),
      list,
      h(
        "div",
        { class: "row-between" },
        meta(`Built-in list from ${formatDate(updated)} · ${edited} changed by you`),
        edited > 0 &&
          button({
            label: "Copy my changes",
            onClick: async () => {
              await navigator.clipboard.writeText(await api.exportLinkEditsJson());
              notify("Your changes are on the clipboard, ready to share.");
            },
          }),
      ),
    );
    await load();
    shell.open();
  }

  function row(ep: EpisodeCard): HTMLElement {
    return listRow(
      h("span", { class: "row-code" }, ep.code),
      ep.title,
      ep.collection_title,
      ep.links_edited && pill("Yours", "purple"),
      platformMarks(ep.platforms),
      button({ label: "Edit", icon: "edit", small: true, ariaLabel: `Edit links for ${ep.title}`, onClick: () => showEditor(ep.id) }),
    );
  }

  async function finish(message: string): Promise<void> {
    await app.refresh();
    if (returnToList) await showList();
    else shell.close();
    notify(message);
  }

  function editor(detail: EpisodeDetail): HTMLElement[] {
    const ep = detail.episode;
    const source = editableSource(detail.sources);
    const isOwnVideo = source !== undefined && isPersonal(source);
    const shown = draftOf(source, detail.official_links);
    const draft = structuredClone(shown);
    const problem = h("p", { class: "problem", role: "alert", tabindex: "-1", hidden: true });
    hasUnsavedEdits = () => JSON.stringify(draft) !== JSON.stringify(shown);

    const bound = (key: "video" | "start" | "end", placeholder: string) => {
      const input = textInput({ value: draft[key], placeholder, on: { input: () => (draft[key] = input.value) } });
      return input;
    };
    const streams = h("div", { class: "stack" });
    const drawStreams = () =>
      fill(
        streams,
        ...draft.streams.map((stream, i) => {
          const url = textInput({
            type: "url",
            value: stream.url,
            placeholder: "https://www.netflix.com/watch/…",
            "aria-label": `Link ${i + 1}`,
            on: { input: () => (stream.url = url.value) },
          });
          const note = textInput({
            value: stream.note,
            placeholder: "Note (optional)",
            "aria-label": `Note for link ${i + 1}`,
            on: { input: () => (stream.note = note.value) },
          });
          return h(
            "div",
            { class: "link-edit" },
            url,
            note,
            stream.url && iconButton("external", "Test this link", () => api.openOfficialSource(url.value)),
            iconButton("trash", `Remove link ${i + 1}`, () => {
              draft.streams.splice(i, 1);
              drawStreams();
            }),
          );
        }),
        button({
          label: "Add a link",
          icon: "plus",
          onClick: () => {
            draft.streams.push({ url: "", note: "" });
            drawStreams();
            [...streams.querySelectorAll<HTMLInputElement>('input[type="url"]')].at(-1)?.focus();
          },
        }),
      );
    drawStreams();

    return [
      panel(
        "Plays inside the app",
        {},
        field("link-video", "YouTube link", bound("video", "https://www.youtube.com/watch?v=…")),
        h(
          "div",
          { class: "toolbar-row" },
          field("link-start", "Starts at", bound("start", "0:00")),
          field("link-end", "Ends at", bound("end", "End of video")),
        ),
        meta("Only official channels such as LEGO work here. Use the times when one long video holds several episodes."),
      ),
      panel("Opens in the browser", {}, streams),
      problem,
      h(
        "div",
        { class: "row-between dialog-foot" },
        actions(
          returnToList && button({ label: "Back to library", icon: "back", onClick: showList }),
          ep.links_edited &&
            button({
              label: "Use built-in links",
              icon: "undo",
              onClick: async () => {
                await api.resetEpisodeLinks(ep.id);
                await finish(`${ep.title} uses the built-in links again.`);
              },
            }),
        ),
        button({
          label: "Save links",
          icon: "check",
          tone: "gold",
          busyLabel: "Checking…",
          onClick: async () => {
            problem.hidden = true;
            try {
              await api.saveEpisodeLinks(ep.id, toLinksInput(draft, shown, isOwnVideo));
            } catch (error) {
              problem.textContent = describeError(error);
              problem.hidden = false;
              problem.focus();
              return;
            }
            await finish(`Links saved for ${ep.title}.`);
          },
        }),
      ),
    ];
  }

  async function showEditor(episodeId: string): Promise<void> {
    const detail = await api.getEpisodeDetail(episodeId, app.query.order_mode);
    shell.setTitle(detail.episode.title, detail.episode.code);
    warned = false;
    fill(shell.body, ...editor(detail));
    shell.open();
  }

  return {
    openLibrary: showList,
    editEpisode: async (episodeId: string) => {
      returnToList = false;
      await showEditor(episodeId);
    },
  };
}

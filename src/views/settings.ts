import { api } from "../api";
import type { App } from "../app";
import { formatDate } from "../format";
import { cryName, forgetCry, loadCry, recordCry, saveCry } from "../player/battleCry";
import { audioContext, entranceSoundOn, setEntranceSound } from "../player/entranceSound";
import type { Preferences } from "../types";
import { actions, button, createDialog, field, meta, panel, segmented, textInput, toggleRow } from "../ui/components";
import { fill, h } from "../ui/dom";
import { attempt, notify } from "../ui/feedback";
import { servicePicker } from "./servicePicker";

const LDRAW_AUTHORS =
  "Alex Taylor, Christian Neumann, Donald Sutter, Evert-Jan Boer, Gerald Lasser, James Jessiman, Magnus Forsberg, Mark Kennedy, Steve Bliss";
const SOUND_AUTHORS = "SketchMan3, florianreichelt, BennettFilmTeacher, vonz, Qvantor and oldedgar";

export function createSettings(app: App) {
  const shell = createDialog("settings-dialog");

  async function save(change: Partial<Preferences>): Promise<void> {
    await api.updatePreferences({ ...app.dashboard.preferences, ...change });
    await app.refresh();
  }
  const saveNow = (change: Partial<Preferences>) => attempt(() => save(change), "Could not save");

  function watching(prefs: Preferences): HTMLElement {
    return panel(
      "Watching",
      {},
      h(
        "div",
        { class: "setting-row" },
        h("span", {}, "Episode order"),
        segmented(
          "Episode order",
          [
            { id: "chronological", label: "Story", icon: "codex" },
            { id: "release", label: "Release", icon: "calendar" },
          ],
          prefs.order_mode,
          (order_mode) => {
            app.query.order_mode = order_mode;
            saveNow({ order_mode });
          },
        ),
      ),
      h("h3", { class: "tile-title" }, "Your streaming services"),
      servicePicker(prefs.preferred_services, (preferred_services) => saveNow({ preferred_services })),
      toggleRow("Play the next episode automatically", prefs.autoplay_next, (autoplay_next) => saveNow({ autoplay_next })),
      toggleRow("Calm mode (less animation)", prefs.reduced_motion, (reduced_motion) => saveNow({ reduced_motion })),
    );
  }

  function sounds(): HTMLElement {
    const host = h("div", { class: "stack" });
    const draw = () => {
      const name = cryName();
      const status = h(
        "p",
        { class: "meta cry-status", role: "status" },
        name
          ? `Ready. ${name} plays when the tornadoes crash together.`
          : "Record yourself shouting “Ninja, go!” or pick a short sound. It stays on this computer.",
      );
      const picker = h("input", {
        type: "file",
        id: "battle-cry",
        class: "input",
        accept: "audio/*",
        on: {
          change: () =>
            attempt(async () => {
              const ctx = audioContext();
              if (!ctx || !picker.files?.[0]) return;
              await saveCry(ctx, picker.files[0]);
              draw();
            }),
        },
      });
      const play = async () => {
        const ctx = audioContext();
        const cry = ctx && (await loadCry(ctx));
        if (!ctx || !cry) return;
        const voice = ctx.createBufferSource();
        voice.buffer = cry;
        voice.connect(ctx.destination);
        voice.start();
      };
      fill(
        host,
        toggleRow("Tornado sounds when an episode opens", entranceSoundOn(), setEntranceSound),
        field("battle-cry", "Your own battle cry", picker),
        status,
        actions(
          button({
            label: name ? "Record again" : "Record “Ninja, go!”",
            busyLabel: "Shout now!",
            tone: "gold",
            onClick: async () => {
              const ctx = audioContext();
              if (!ctx) return;
              status.classList.add("is-recording");
              status.textContent = "Listening. Shout now!";
              try {
                await recordCry(ctx);
              } finally {
                draw();
              }
            },
          }),
          name && button({ label: "Listen", icon: "play", onClick: play }),
          name &&
            button({
              label: "Remove",
              onClick: () => {
                forgetCry();
                draw();
              },
            }),
        ),
      );
    };
    draw();
    return panel("Sounds", {}, host);
  }

  function links(prefs: Preferences): HTMLElement {
    const result = meta(`Checked ${formatDate(app.dashboard.last_verified_at)}`);
    const feed = textInput({ type: "url", placeholder: "https://", value: prefs.remote_catalog_url });
    return panel(
      "Episode links",
      { action: button({ label: "Open link library", icon: "link", tone: "gold", onClick: () => openLibrary() }) },
      h("p", {}, `${app.dashboard.available_episodes} of ${app.dashboard.total_episodes} episodes play inside the app. The rest open on their streaming service.`),
      toggleRow("Update links and check videos every day", prefs.auto_daily_check, (auto_daily_check) => saveNow({ auto_daily_check })),
      actions(
        button({
          label: "Check now",
          busyLabel: "Checking…",
          liveException: "Runs the scheduled daily link check on demand",
          onClick: async () => {
            const report = await api.runCatalogMaintenance();
            await app.refresh();
            const list = !report.catalog_reachable
              ? "The newest link list could not be reached."
              : report.catalog_updated_count > 0
                ? "New links were added."
                : "Links are up to date.";
            result.textContent = `${report.healthy_sources} of ${report.checked_sources} videos work. ${list}`;
          },
        }),
        result,
      ),
      h(
        "details",
        {},
        h("summary", {}, "Use another catalog as well"),
        field("feed-url", "Web address of a catalog file", feed),
        button({
          label: "Save address",
          onClick: async () => {
            await save({ remote_catalog_url: feed.value.trim() });
            notify("Catalog address saved.");
          },
        }),
      ),
    );
  }

  function backup(): HTMLElement {
    const text = h("textarea", {
      class: "input input-code",
      rows: 5,
      placeholder: '{"watched": ["PE01", "S01E01"]}',
    });
    const report = h("p", { class: "meta", role: "status" });
    const run = async (work: () => ReturnType<typeof api.importTimelineText>) => {
      const result = await work();
      await app.refresh();
      report.textContent = `${result.episodes_matched} episodes matched, ${result.progress_updated} updated.`;
    };
    return h(
      "details",
      { class: "panel" },
      h("summary", {}, "Back up or import watch history"),
      field("import-text", "Paste a backup, a list or a web address", text),
      actions(
        button({
          label: "Import",
          onClick: () => {
            const value = text.value.trim();
            return run(() => (value.startsWith("https://") ? api.importTimelineUrl(value) : api.importTimelineText(value)));
          },
        }),
        button({
          label: "Show my backup",
          onClick: async () => {
            text.value = await api.exportProgressJson();
            report.textContent = "Copy this text and keep it somewhere safe.";
          },
        }),
      ),
      report,
    );
  }

  function credits(): HTMLElement {
    return h(
      "details",
      { class: "panel" },
      h("summary", {}, "Credits"),
      h("p", {}, `The moving minifigures are pictures of 3D parts from the LDraw library (library.ldraw.org), posed and coloured by this project. Part authors: ${LDRAW_AUTHORS}. Licence: CC BY 4.0 (creativecommons.org/licenses/by/4.0).`),
      h("p", {}, `Sounds, all CC0: ${SOUND_AUTHORS}.`),
      h("p", {}, "Minifigure names, sets and photos: Rebrickable (rebrickable.com)."),
    );
  }

  const openLibrary = () => {
    shell.close();
    return app.openLinkLibrary();
  };

  return (): void => {
    const prefs = app.dashboard.preferences;
    shell.setTitle("Settings");
    fill(
      shell.body,
      watching(prefs),
      sounds(),
      links(prefs),
      backup(),
      panel(
        "Welcome tour",
        {},
        actions(
          button({
            label: "Run the tour again",
            onClick: () => {
              shell.close();
              app.startWalkthrough();
            },
          }),
        ),
      ),
      credits(),
      meta(
        "Spinjitzu Atlas is an unofficial, non-commercial, MIT open-source fan companion. LEGO®, NINJAGO®, the Minifigure and SPINJITZU® are trademarks of The LEGO Group, which does not sponsor, authorize or endorse this app. No videos or official logos are hosted or downloaded.",
      ),
    );
    shell.open();
  };
}

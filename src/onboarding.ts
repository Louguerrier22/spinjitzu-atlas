import { api } from "./api";
import { HERO_MONASTERY_ART } from "./assets";
import { clampVolume, loadSavedAudioSettings, saveAudioSettings } from "./player";
import type { DashboardPayload, EpisodeCard, OrderMode, Preferences } from "./types";

const ONBOARDING_STORAGE_KEY = "spinjitzu_onboarding_v1_done";

export function hasCompletedOnboarding(): boolean {
  try {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem(ONBOARDING_STORAGE_KEY) === "true";
  } catch {
    return true;
  }
}

export function markOnboardingCompleted(): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(ONBOARDING_STORAGE_KEY, "true");
  } catch {
    // Ignore storage errors
  }
}

export interface OnboardingProps {
  dashboard: DashboardPayload;
  onFinished: (summaryMessage: string) => Promise<void>;
}

type ProgressChoice = "keep" | "exact_spot" | "pick_seasons";

export function openOnboardingWalkthrough(props: OnboardingProps): void {
  const dialog = document.getElementById("onboarding-dialog") as HTMLDialogElement | null;
  const bodyEl = document.getElementById("onboarding-dialog-body");
  const stepBadge = document.getElementById("onboarding-step-badge");
  const skipBtn = document.getElementById("btn-skip-onboarding");
  if (!dialog || !bodyEl || !stepBadge) return;

  const { dashboard } = props;
  const eras = dashboard.eras;
  const collections = [...dashboard.collections].sort(
    (a, b) => a.chronological_rank - b.chronological_rank,
  );

  let step = 1; // 1..4
  let progressChoice: ProgressChoice = dashboard.watched_episodes > 0 ? "keep" : "keep";

  // Exact-spot state (Season dropdown -> Episode dropdown)
  let selectedCollectionId =
    dashboard.next_unwatched?.collection_id ?? collections[0]?.id ?? "pilots";
  let selectedEpisodeId = dashboard.next_unwatched?.id ?? "";
  let selectedEpisodeLabel = dashboard.next_unwatched
    ? `Ep ${dashboard.next_unwatched.episode_number}: ${dashboard.next_unwatched.title}`
    : "";
  let cachedEpisodes = new Map<string, EpisodeCard[]>();
  let episodeLoadNonce = 0;

  // Multi-season checklist state (pre-check already-completed seasons!)
  const checkedSeasonIds = new Set<string>(
    collections
      .filter((c) => c.total_episodes > 0 && c.watched_episodes >= c.total_episodes)
      .map((c) => c.id),
  );
  const initialCompletedIds = new Set<string>(checkedSeasonIds);

  // Preferences state
  const prefs: Preferences = { ...dashboard.preferences };
  const savedAudio = loadSavedAudioSettings();
  let volume = savedAudio.volume;

  const handleSkip = () => {
    markOnboardingCompleted();
    if (dialog.open) dialog.close();
  };

  if (skipBtn) {
    skipBtn.onclick = handleSkip;
  }
  dialog.oncancel = () => {
    markOnboardingCompleted();
  };

  function renderStep(): void {
    bodyEl!.replaceChildren();
    stepBadge!.textContent = `STEP ${step} OF 4`;

    // Progress dots bar
    const dots = document.createElement("div");
    dots.className = "onboarding-step-dots";
    const labels = ["Welcome", "What You Watched", "Watch Style", "Ready!"];
    labels.forEach((lbl, idx) => {
      const n = idx + 1;
      const pill = document.createElement("span");
      pill.className = `onboarding-dot ${n === step ? "is-active" : n < step ? "is-done" : ""}`;
      pill.textContent = `${n < step ? "★" : n}. ${lbl}`;
      dots.appendChild(pill);
    });
    bodyEl!.appendChild(dots);

    if (step === 1) {
      renderWelcomeStep();
    } else if (step === 2) {
      renderProgressStep();
    } else if (step === 3) {
      renderStyleStep();
    } else {
      renderFinishStep();
    }
  }

  function renderWelcomeStep(): void {
    const hero = document.createElement("div");
    hero.className = "onboarding-hero";
    const img = document.createElement("img");
    img.src = HERO_MONASTERY_ART;
    img.alt = "Monastery of Spinjitzu";
    const text = document.createElement("div");
    text.className = "onboarding-hero-text";
    const h = document.createElement("h3");
    h.textContent = "Welcome to Spinjitzu Atlas, Ninja!";
    const p = document.createElement("p");
    p.textContent =
      "Let's set up your Ninjago adventure hub in 30 seconds so it starts right where you are in the show!";
    text.append(h, p);
    hero.append(img, text);

    const tourGrid = document.createElement("div");
    tourGrid.className = "onboarding-tour-grid";
    const cards: [string, string, string][] = [
      ["📺", "Watch Episodes", "200+ official LEGO YouTube episodes cleanly split with auto-next & fullscreen!"],
      ["🌌", "16 Realms & Timeline", "Explore floating Realm portals, Trigger The Merge, and toggle optional Side Quests!"],
      ["🧱", "Minifig Toybox", "Unlock & level up Ninja heroes and collect their LEGO minifigures as you watch!"],
      ["📖", "Picture-Book Codex", "Learn how Spinjitzu, Source Dragons & The Merge work with fun illustrations!"],
    ];
    for (const [emoji, title, desc] of cards) {
      const card = document.createElement("div");
      card.className = "game-panel";
      const h4 = document.createElement("strong");
      h4.style.fontSize = "15px";
      h4.textContent = `${emoji} ${title}`;
      const d = document.createElement("div");
      d.className = "section-meta";
      d.textContent = desc;
      card.append(h4, d);
      tourGrid.appendChild(card);
    }

    const nav = buildNavRow(null, "Let's Set Up My Progress →", () => {
      step = 2;
      renderStep();
    });
    bodyEl!.append(hero, tourGrid, nav);
  }

  function renderProgressStep(): void {
    const intro = document.createElement("p");
    intro.className = "section-meta";
    intro.style.margin = "0";
    intro.textContent =
      "Already watched some Ninjago? Pick your exact spot or check off seasons below — we'll unlock all your heroes automatically!";

    const choiceGrid = document.createElement("div");
    choiceGrid.className = "onboarding-choice-grid";

    const choices: [ProgressChoice, string, string][] = [
      [
        "keep",
        dashboard.watched_episodes > 0 ? "👍 Keep My Current Progress" : "🌟 Brand New! Start at Episode 1",
        dashboard.watched_episodes > 0
          ? `Stay at ${dashboard.watched_episodes} watched episodes`
          : "Start from the very first Pilot episode",
      ],
      [
        "exact_spot",
        "⚡ Pick My Exact Season & Episode",
        "Use dropdowns to jump right to where you are — marks everything before it watched!",
      ],
      [
        "pick_seasons",
        "✅ Check Off Seasons I've Watched",
        "Watched out of order? Open any Era dropdown and check off specific seasons!",
      ],
    ];

    const detailHost = document.createElement("div");
    detailHost.style.display = "flex";
    detailHost.style.flexDirection = "column";
    detailHost.style.gap = "12px";

    const choiceBtns: { id: ProgressChoice; btn: HTMLButtonElement }[] = [];

    for (const [id, title, sub] of choices) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `onboarding-choice-card ${progressChoice === id ? "is-selected" : ""}`;
      btn.setAttribute("aria-pressed", String(progressChoice === id));
      const t = document.createElement("strong");
      t.textContent = title;
      const s = document.createElement("span");
      s.className = "section-meta";
      s.textContent = sub;
      btn.append(t, s);
      btn.addEventListener("click", () => {
        progressChoice = id;
        for (const item of choiceBtns) {
          const active = item.id === id;
          item.btn.classList.toggle("is-selected", active);
          item.btn.setAttribute("aria-pressed", String(active));
        }
        renderProgressDetail();
      });
      choiceBtns.push({ id, btn });
      choiceGrid.appendChild(btn);
    }

    const nav = buildNavRow(
      () => {
        step = 1;
        renderStep();
      },
      "Next: Watch Style →",
      () => {
        if (progressChoice === "exact_spot" && !selectedEpisodeId) return;
        step = 3;
        renderStep();
      },
    );
    const nextBtn = nav.querySelector<HTMLButtonElement>("[data-onb-next]");
    const syncNextDisabled = () => {
      if (!nextBtn) return;
      nextBtn.disabled = progressChoice === "exact_spot" && !selectedEpisodeId;
    };

    function renderProgressDetail(): void {
      detailHost.replaceChildren();
      syncNextDisabled();

      if (progressChoice === "keep") {
        const note = document.createElement("div");
        note.className = "big-idea-example";
        note.textContent =
          dashboard.watched_episodes > 0
            ? `Your ${dashboard.watched_episodes} watched episodes stay untouched! Next up: ${dashboard.next_unwatched?.title ?? "Adventure Hub"}.`
            : "Awesome! You'll start fresh at Pilot Episode 1: Way of the Ninja!";
        detailHost.appendChild(note);
        return;
      }

      if (progressChoice === "exact_spot") {
        const panel = document.createElement("div");
        panel.className = "game-panel";

        const seasonLabel = document.createElement("label");
        seasonLabel.setAttribute("for", "onb-season-select");
        seasonLabel.style.fontWeight = "800";
        seasonLabel.textContent = "1. Pick the Season or Special you're on:";

        const seasonSelect = document.createElement("select");
        seasonSelect.id = "onb-season-select";
        seasonSelect.className = "select";

        for (const era of eras) {
          const eraCols = collections.filter((c) => c.era_id === era.id);
          if (eraCols.length === 0) continue;
          const grp = document.createElement("optgroup");
          grp.label = `${era.name.split("—")[0].trim()} (${era.years})`;
          for (const col of eraCols) {
            const opt = new Option(`${col.title} (${col.total_episodes} eps)`, col.id);
            grp.appendChild(opt);
          }
          seasonSelect.appendChild(grp);
        }
        seasonSelect.value = selectedCollectionId;

        const epLabel = document.createElement("label");
        epLabel.setAttribute("for", "onb-episode-select");
        epLabel.style.fontWeight = "800";
        epLabel.textContent = "2. Pick the Episode you want to watch NEXT:";

        const epSelect = document.createElement("select");
        epSelect.id = "onb-episode-select";
        epSelect.className = "select";

        const hint = document.createElement("div");
        hint.className = "big-idea-example";
        hint.textContent =
          "Everything BEFORE the episode you pick will be marked Watched ★, and this episode will be your Next Up!";

        async function loadEpisodesForSelect(colId: string): Promise<void> {
          const nonce = ++episodeLoadNonce;
          selectedEpisodeId = "";
          selectedEpisodeLabel = "";
          syncNextDisabled();
          epSelect.replaceChildren(new Option("Loading episodes...", ""));
          epSelect.disabled = true;
          try {
            let eps = cachedEpisodes.get(colId);
            if (!eps) {
              const page = await api.queryEpisodes({
                search: "",
                era_id: "all",
                collection_id: colId,
                kind: "all",
                watched_filter: "all",
                order_mode: "chronological",
                page: 1,
                page_size: 40,
              });
              eps = page.items;
              cachedEpisodes.set(colId, eps);
            }
            if (nonce !== episodeLoadNonce) return;
            epSelect.replaceChildren();
            for (const ep of eps) {
              epSelect.add(new Option(`Ep ${ep.episode_number}: ${ep.title}`, ep.id));
            }
            if (eps[0]) {
              selectedEpisodeId = eps[0].id;
              epSelect.value = eps[0].id;
              selectedEpisodeLabel = `Ep ${eps[0].episode_number}: ${eps[0].title}`;
            }
          } catch {
            if (nonce !== episodeLoadNonce) return;
            epSelect.replaceChildren(new Option("Could not load episodes", ""));
          } finally {
            if (nonce === episodeLoadNonce) {
              epSelect.disabled = false;
              syncNextDisabled();
            }
          }
        }

        seasonSelect.addEventListener("change", () => {
          selectedCollectionId = seasonSelect.value;
          loadEpisodesForSelect(selectedCollectionId);
        });
        epSelect.addEventListener("change", () => {
          selectedEpisodeId = epSelect.value;
          selectedEpisodeLabel = epSelect.selectedOptions[0]?.textContent ?? "";
          syncNextDisabled();
        });

        panel.append(seasonLabel, seasonSelect, epLabel, epSelect, hint);
        detailHost.appendChild(panel);
        loadEpisodesForSelect(selectedCollectionId);
        return;
      }

      // Multi-season collapsible Era dropdowns!
      for (const era of eras) {
        const eraCols = collections.filter((c) => c.era_id === era.id);
        if (eraCols.length === 0) continue;

        const details = document.createElement("details");
        details.className = "onboarding-era-details";
        details.open = era.id === "classic";

        const summary = document.createElement("summary");
        summary.className = "onboarding-era-summary";
        const countChecked = () => eraCols.filter((c) => checkedSeasonIds.has(c.id)).length;
        const sumText = document.createElement("span");
        const updateSummary = () => {
          sumText.textContent = `▾ ${era.name.split("—")[0].trim()} (${era.years}) — ${countChecked()}/${eraCols.length} selected`;
        };
        updateSummary();
        summary.appendChild(sumText);
        details.appendChild(summary);

        const eraActions = document.createElement("div");
        eraActions.style.marginTop = "8px";
        const toggleAllBtn = document.createElement("button");
        toggleAllBtn.type = "button";
        toggleAllBtn.className = "game-btn btn-gold";
        toggleAllBtn.style.padding = "4px 10px";
        toggleAllBtn.style.fontSize = "12px";
        toggleAllBtn.textContent = "Toggle Whole Era";
        toggleAllBtn.addEventListener("click", () => {
          const allSelected = eraCols.every((c) => checkedSeasonIds.has(c.id));
          for (const c of eraCols) {
            if (allSelected) checkedSeasonIds.delete(c.id);
            else checkedSeasonIds.add(c.id);
          }
          details.querySelectorAll<HTMLInputElement>("input[type='checkbox']").forEach((cb) => {
            cb.checked = !allSelected;
          });
          updateSummary();
        });
        eraActions.appendChild(toggleAllBtn);
        details.appendChild(eraActions);

        const sGrid = document.createElement("div");
        sGrid.className = "onboarding-season-grid";
        for (const col of eraCols) {
          const lbl = document.createElement("label");
          lbl.className = "onboarding-season-check";
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = checkedSeasonIds.has(col.id);
          cb.addEventListener("change", () => {
            if (cb.checked) checkedSeasonIds.add(col.id);
            else checkedSeasonIds.delete(col.id);
            updateSummary();
          });
          const txt = document.createElement("span");
          txt.textContent = `${col.title} (${col.total_episodes} eps)`;
          lbl.append(cb, txt);
          sGrid.appendChild(lbl);
        }
        details.appendChild(sGrid);
        detailHost.appendChild(details);
      }
    }

    renderProgressDetail();
    bodyEl!.append(intro, choiceGrid, detailHost, nav);
  }

  function renderStyleStep(): void {
    const panel = document.createElement("div");
    panel.className = "game-panel";

    // 1. Order Mode
    const orderRow = document.createElement("div");
    orderRow.className = "setting-row";
    const orderLbl = document.createElement("span");
    orderLbl.textContent = "Watch Order";
    const orderBtns = document.createElement("div");
    orderBtns.className = "inline-actions";
    const bStory = document.createElement("button");
    bStory.type = "button";
    bStory.textContent = "📖 Story Order (Recommended)";
    const bRelease = document.createElement("button");
    bRelease.type = "button";
    bRelease.textContent = "📅 TV Release Order";

    const syncOrder = (mode: OrderMode) => {
      prefs.order_mode = mode;
      bStory.className = `game-btn ${mode === "chronological" ? "btn-gold" : "btn-white"}`;
      bRelease.className = `game-btn ${mode === "release" ? "btn-blue" : "btn-white"}`;
    };
    bStory.addEventListener("click", () => syncOrder("chronological"));
    bRelease.addEventListener("click", () => syncOrder("release"));
    syncOrder(prefs.order_mode);
    orderBtns.append(bStory, bRelease);
    orderRow.append(orderLbl, orderBtns);

    // 2. Autoplay Next
    const autoRow = document.createElement("label");
    autoRow.className = "setting-row";
    const autoLbl = document.createElement("span");
    autoLbl.textContent = "▶ Auto-play the next episode when one finishes";
    const autoCb = document.createElement("input");
    autoCb.type = "checkbox";
    autoCb.checked = prefs.autoplay_next;
    autoCb.addEventListener("change", () => {
      prefs.autoplay_next = autoCb.checked;
    });
    autoRow.append(autoLbl, autoCb);

    // 3. Starting Volume
    const volRow = document.createElement("div");
    volRow.className = "setting-row";
    const volLbl = document.createElement("span");
    volLbl.textContent = `🔊 Starting Video Volume: ${volume}%`;
    const volInput = document.createElement("input");
    volInput.type = "range";
    volInput.min = "0";
    volInput.max = "100";
    volInput.value = String(volume);
    volInput.style.width = "160px";
    volInput.style.accentColor = "#eab308";
    volInput.addEventListener("input", () => {
      volume = clampVolume(Number(volInput.value));
      volLbl.textContent = `${volume === 0 ? "🔇" : "🔊"} Starting Video Volume: ${volume}%`;
    });
    volRow.append(volLbl, volInput);

    // 4. Reduced Motion
    const motionRow = document.createElement("label");
    motionRow.className = "setting-row";
    const motionLbl = document.createElement("span");
    motionLbl.textContent = "🧘 Calm Mode (reduce animations)";
    const motionCb = document.createElement("input");
    motionCb.type = "checkbox";
    motionCb.checked = prefs.reduced_motion;
    motionCb.addEventListener("change", () => {
      prefs.reduced_motion = motionCb.checked;
    });
    motionRow.append(motionLbl, motionCb);

    panel.append(orderRow, autoRow, volRow, motionRow);

    const nav = buildNavRow(
      () => {
        step = 2;
        renderStep();
      },
      "Review & Finish →",
      () => {
        step = 4;
        renderStep();
      },
    );
    bodyEl!.append(panel, nav);
  }

  function renderFinishStep(): void {
    const panel = document.createElement("div");
    panel.className = "game-panel";

    const h = document.createElement("h3");
    h.className = "section-heading";
    h.textContent = "🎉 You're All Set, Ninja!";

    const summaryList = document.createElement("div");
    summaryList.style.display = "flex";
    summaryList.style.flexDirection = "column";
    summaryList.style.gap = "8px";

    const colTitle =
      collections.find((c) => c.id === selectedCollectionId)?.title ?? selectedCollectionId;

    const progressSummary =
      progressChoice === "exact_spot" && selectedEpisodeId
        ? `📺 Progress: Catch up right to ${colTitle} — ${selectedEpisodeLabel}`
        : progressChoice === "pick_seasons"
          ? `📺 Progress: ${checkedSeasonIds.size} seasons marked watched`
          : `📺 Progress: Keeping your current watch history (${dashboard.watched_episodes} watched)`;

    const lines = [
      progressSummary,
      `📖 Order: ${prefs.order_mode === "chronological" ? "Official Story Order" : "TV Release Order"}`,
      `▶ Auto-Play Next: ${prefs.autoplay_next ? "ON" : "OFF"} · 🔊 Volume: ${volume}%`,
      "💡 Tip: You can re-run this walkthrough anytime in Settings (⚙️)!",
    ];

    for (const line of lines) {
      const div = document.createElement("div");
      div.className = "big-idea-example";
      div.textContent = line;
      summaryList.appendChild(div);
    }

    const errBanner = document.createElement("div");
    errBanner.className = "toast-banner is-error";
    errBanner.hidden = true;

    panel.append(h, summaryList, errBanner);

    const nav = document.createElement("div");
    nav.className = "section-header onboarding-sticky-nav";
    const backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "game-btn btn-white";
    backBtn.textContent = "← Back";
    backBtn.addEventListener("click", () => {
      step = 3;
      renderStep();
    });

    const finishBtn = document.createElement("button");
    finishBtn.type = "button";
    finishBtn.className = "game-btn btn-gold";
    finishBtn.textContent = "▶ Save & Enter Adventure Hub!";
    finishBtn.addEventListener("click", async () => {
      finishBtn.disabled = true;
      finishBtn.textContent = "Saving your Ninja setup...";
      errBanner.hidden = true;
      try {
        saveAudioSettings(volume, volume === 0);
        await api.updatePreferences(prefs);

        if (progressChoice === "exact_spot" && selectedEpisodeId) {
          await api.markWatchedBeforeEpisode(selectedEpisodeId);
        } else if (progressChoice === "pick_seasons") {
          const changed = collections.filter(
            (col) => checkedSeasonIds.has(col.id) !== initialCompletedIds.has(col.id),
          );
          await Promise.all(
            changed.map((col) => api.setCollectionWatched(col.id, checkedSeasonIds.has(col.id))),
          );
        }

        markOnboardingCompleted();
        if (dialog!.open) dialog!.close();
        await props.onFinished("Ninja setup saved! Welcome to Spinjitzu Atlas ★");
      } catch (err) {
        errBanner.textContent = `Could not save setup: ${String(err)}`;
        errBanner.hidden = false;
        finishBtn.textContent = "▶ Try Saving Again";
      } finally {
        finishBtn.disabled = false;
      }
    });

    nav.append(backBtn, finishBtn);
    bodyEl!.append(panel, nav);
  }

  function buildNavRow(
    onBack: (() => void) | null,
    nextLabel: string,
    onNext: () => void,
  ): HTMLElement {
    const row = document.createElement("div");
    row.className = "section-header onboarding-sticky-nav";
    if (onBack) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "game-btn btn-white";
      b.textContent = "← Back";
      b.addEventListener("click", onBack);
      row.appendChild(b);
    } else {
      row.appendChild(document.createElement("span"));
    }
    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.dataset.onbNext = "1";
    nextBtn.className = "game-btn btn-gold";
    nextBtn.textContent = nextLabel;
    nextBtn.addEventListener("click", onNext);
    row.appendChild(nextBtn);
    return row;
  }

  renderStep();
  if (!dialog.open) {
    dialog.showModal();
  }
  const firstPrimary = bodyEl.querySelector<HTMLButtonElement>("[data-onb-next]");
  firstPrimary?.focus();
}

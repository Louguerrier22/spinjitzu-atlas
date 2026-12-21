# Spinjitzu Atlas

**Spinjitzu Atlas** is a lightweight, native Rust open-source desktop platform (Tauri v2 + SQLite + zero-framework TypeScript) for watching, mapping, and exploring the entire LEGO Ninjago universe locally.

## Features

- **Complete Ninjago Universe Catalog (343 entries across 4 Eras & 31 Collections):** Pilots, 2011 Mini-Movies, Seasons 1–15 (*Rise of the Snakes* through *Crystalized*), *Chen's Chair*, *Tall Tales*, *Wu's Teas*, *Day of the Departed*, *Decoded*, *Tales from the Monastery of Spinjitzu*, *Prime Empire Original Shorts*, *The Island*, *The Virtues of Spinjitzu*, *Dragons Rising* Seasons 1–3, and *The Elemental Mechs*.
- **200+ Live-Verified Official LEGO YouTube Episodes Out of the Box:** Pre-seeded with official English uploads from LEGO's YouTube channel (`youtube-nocookie.com` embeds), cleanly split into standalone episodes via exact chapter timestamps (`start_sec..end_sec`). Episodes not on official YouTube are never invented—they link honestly to official streaming platforms (LEGO.com, Netflix, Tubi) or optional user-owned local files.
- **100% App-Controlled Theater Player:** Custom Play/Pause, `-10s / +10s` skip, episode-only timeline slider, persistent volume & mute, edge-to-edge video fullscreen (`F`), semi-transparent pause screen, auto-watched detection (≥90% / last 30s), and 5-second "Up Next" auto-advance.
- **Kid-Friendly First-Start Welcome Walkthrough:** Interactive 4-step setup wizard on first launch (replayable anytime in Settings) with Era/Season/Episode dropdowns, multi-season checkboxes, watch order, autoplay, and starting volume.
- **16 Realms Floating Portals Map & Merge Animation:** Interactive cosmic sky map of all 16 Realms with golden storyline travel paths, glowing dotted **Bonus Side-Quest Islands**, a live **`Trigger The Merge!`** snap animation, and zoom-in **Stepping-Stone Episode Paths** with lore-accurate character portraits.
- **Official Timeline Tree:** Visual branching tree with a golden Main Story trunk, distinct `Canon Bridge` vs `Optional Bonus` branches, collapsible Eras, Story vs. TV Release Order toggle, and 1-click **Mark Whole Season** / **Mark This & Earlier Watched** catch-up buttons.
- **Minifigure Toybox & Episode-Driven Unlocks:** 23 characters with unique portraits, English voice actors, elemental powers, 28 official LEGO minifigures (`njo...` catalog codes & set numbers), IRL ownership checklists, and automatic hero unlocks & leveling as you watch.
- **Picture-Book Universe Codex:** Interactive **"How Ninjago Works"** visual Story Tree, 6 custom-illustrated **"Big Ideas"** concept cards (*Spinjitzu, The Merge, Source Dragons, 4 Golden Weapons, Rising Dragon vs. Shatterspin, Mechs & Bounty*), Elemental Powers, Artifacts, and Factions.
- **Daily Automatic Catalog Sync, Importer & Backup:** Non-blocking background verification (bounded concurrency of 6, 8s timeout) via YouTube oEmbed, plus JSON / `localStorage` / CSV / HTTPS URL import and JSON watch-history export.
- **Ultra-Lightweight & Fast:** Uses the OS WebView (WebView2 on Windows, WebKit on macOS/Linux — no bundled Chromium), zero frontend runtime frameworks (~46 KB gzipped UI bundle), SQLite WAL mode, and LTO-stripped Rust release binaries.

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop Runtime & IPC | Tauri v2 (Rust, OS WebView2 / WebKit) |
| Local Database | Bundled SQLite (`rusqlite`) with WAL mode & indexed queries |
| Async & HTTP | `tokio` + `reqwest` (`rustls-tls`, bounded concurrency) |
| Frontend & Mind Map | Zero-framework TypeScript + SVG + CSS Custom Properties + Vite |

## Prerequisites

- **Rust** 1.80+ (`rustup` / `cargo`)
- **Node.js** 20+ (`npm`)
- **Windows:** WebView2 Runtime (built into Windows 10/11) and MSVC Build Tools
- **Linux:** `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`
- **macOS:** Xcode Command Line Tools

## Development

```bash
# Install frontend dev tools
npm install

# Run native desktop app in dev mode
npm run tauri dev

# Type-check & build frontend bundle
npm run build

# Run frontend unit tests
npm test

# Run Rust unit & integration tests
cargo test --manifest-path src-tauri/Cargo.toml

# Build optimized native installer
npm run tauri build
```

## Keyboard Shortcuts (Player)

| Key | Action |
|---|---|
| `Space` / `K` | Play or pause |
| `←` / `→` | Rewind or skip forward 10 seconds |
| `F` | Toggle edge-to-edge video fullscreen |
| `N` | Mark current episode watched and jump to next episode |
| `Esc` | Exit video fullscreen (or close dialog) |

## Documentation

- [Architecture & Performance](docs/architecture.md)
- [Catalog & Source Schema](docs/catalog-schema.md)
- [Importing from Ninjago Timeline](docs/importing.md)
- [Design DNA & Threat Model](docs/design-dna.md)
- [Contributing Guide](CONTRIBUTING.md)

## Disclaimer & Legal Notice

Spinjitzu Atlas is an independent, unofficial, non-commercial open-source fan companion licensed under the MIT License. **LEGO®, NINJAGO®, the Minifigure, and SPINJITZU® are trademarks of The LEGO Group, which does not sponsor, authorize, or endorse this application.** This application does not host, bundle, or download copyrighted video files or official LEGO imagery. See [LEGAL.md](LEGAL.md) for the full copyright and trademark notice.

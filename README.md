# Spinjitzu Atlas

**Spinjitzu Atlas** is a lightweight, native Rust open-source desktop platform (Tauri v2 + SQLite + zero-framework TypeScript) for watching, mapping, and exploring the entire LEGO Ninjago universe locally.

## Features

- **Complete Ninjago Universe Catalog (300+ entries):** Pilots, 2011 Mini-Movies, Seasons 1–15 (*Rise of the Snakes* through *Crystalized*), *Chen's Chair*, *Tall Tales*, *Wu's Teas*, *Day of the Departed*, *Decoded*, *Tales from the Monastery of Spinjitzu*, *Prime Empire Original Shorts*, *The Island*, *The Virtues of Spinjitzu*, *Dragons Rising* Seasons 1–3, and *The Elemental Mechs*.
- **Interactive Universe Mind Map:** Pan-and-zoom SVG mind map with **Timeline & Arcs Mode** (Universe → Eras → Seasons/Specials/Shorts + golden story bridges) and **Character Web Mode** (elemental heroes, mentors, and villains with relationship edges).
- **Episode Cast, Voice Actors & Official LEGO Minifigures:** Every episode lists its featured characters, elemental powers, voice actors, and era-matched LEGO minifigure variants (BrickLink/catalog codes, LEGO set numbers, and accessories), plus a searchable **Characters & Figs** encyclopedia.
- **Story Chronology & Release Order:** Switch instantly between canon narrative chronology and original broadcast release dates.
- **Official YouTube Sources Only:** Prioritizes official English uploads via privacy-enhanced `youtube-nocookie.com` embeds and strictly rejects unofficial reupload channels.
- **Honest Availability & Legal Fallbacks:** Episodes without a verified official YouTube upload are clearly marked **Unavailable**—never invented—with one-click links to official platforms (LEGO YouTube, LEGO.com, Netflix, Tubi) and optional local user-owned file playback.
- **Compilation Timestamp Splitting:** Plays exact `[start_sec, end_sec]` segments inside official multi-episode compilations.
- **Resume, Auto-Watched & Auto-Advance:** Saves playback timestamps locally in SQLite, automatically marks episodes watched at 90% or within 30 seconds of completion, and provides a 5-second "Up Next" auto-advance bar.
- **Continue Watching & Next Unwatched:** Immediate hero spotlight and per-era completion progress bars.
- **Daily Automatic Catalog Sync & Broken-Link Verification:** Non-blocking background verification with bounded concurrency (6 concurrent checks, 8s timeout) via YouTube oEmbed.
- **Ninjago Timeline Importer & Exporter:** Import watch progress and verified official sources from JSON, browser `localStorage` dumps, CSV, or HTTPS URLs; export your SQLite watch history to JSON anytime.
- **Ultra-Lightweight & Fast:** Uses the OS WebView (WebView2 on Windows, WebKit on macOS/Linux — no bundled Chromium), zero frontend runtime frameworks (<20 KB gzipped UI bundle), SQLite WAL mode, and LTO-stripped Rust release binaries.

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
| `F` | Toggle fullscreen |
| `N` | Jump to next episode in active order |
| `Esc` | Close player or character dossier |

## Documentation

- [Architecture & Performance](docs/architecture.md)
- [Catalog & Source Schema](docs/catalog-schema.md)
- [Importing from Ninjago Timeline](docs/importing.md)
- [Design DNA & Threat Model](docs/design-dna.md)
- [Contributing Guide](CONTRIBUTING.md)

## Disclaimer & Legal Notice

Spinjitzu Atlas is an independent, unofficial, non-commercial open-source fan companion licensed under the MIT License. **LEGO®, NINJAGO®, the Minifigure, and SPINJITZU® are trademarks of The LEGO Group, which does not sponsor, authorize, or endorse this application.** This application does not host, bundle, or download copyrighted video files or official LEGO imagery. See [LEGAL.md](LEGAL.md) for the full copyright and trademark notice.

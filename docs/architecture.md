# How Spinjitzu Atlas Is Built

Spinjitzu Atlas keeps heavy work (SQLite storage, catalog queries, character progression, and link checks) in Rust and keeps the UI in lightweight vanilla TypeScript rendered inside your operating system's native WebView.

```mermaid
flowchart LR
    UI["Vanilla TypeScript UI (~60 KB gz)"] <-->|Tauri v2 IPC| CMD["commands.rs (Async)"]
    CMD -->|spawn_blocking| DB["db.rs (SQLite WAL)"]
    CAT["catalog/atlas-catalog.json"] --> DB
    CMD --> CODEX["codex.rs & encyclopedia.rs"]
    CMD --> IMP["importer.rs"]
    CMD --> VER["verifier.rs"]
    VER -->|Semaphore(6), 8s timeout| YT["YouTube oEmbed / Catalog on GitHub"]
```

## Where Things Live

| Path | What it holds |
|---|---|
| `catalog/atlas-catalog.json` | All episodes and links ([format](catalog-schema.md)) |
| `catalog/minifigures.json` | Every Ninjago minifigure and its sets, from [Rebrickable](https://rebrickable.com/downloads/). Refresh it with `npm run minifigures:update`, at most once a day |
| `src-tauri/src/providers.rs` | The streaming services, their domains and link formats |
| `src/ui/` | Shared building blocks: elements, buttons, panels, dialogs, messages |
| `src/views/` | One file for each screen, made from those blocks |
| `src/player/` | Video player, controls and episode details |
| `src/services.ts` | Picks where an episode opens: favourite service first, YouTube as the backup |
| `src/styles/tokens.css` | Colours, spacing, type and timing used everywhere |
| `src/preview/` | A stand-in for the Rust side, so `npm run dev` shows the real catalog in a browser. It is left out of the built app |

After changing characters or the codex in Rust, refresh the preview data with `cargo run --manifest-path src-tauri/Cargo.toml --example dump_preview_lore > src/preview/lore.json`.

## Why It Stays Fast

- **Native OS WebView:** Tauri v2 uses Windows WebView2 or macOS/Linux WebKit instead of bundling a full Chromium browser.
- **Video drawing on Windows:** two WebView2 settings in `tauri.conf.json` belong together. `--disable-direct-composition` avoids a [WebView2 bug](https://github.com/MicrosoftEdge/WebView2Feedback/issues/5723) where HDR screens swap between two old frames. `SkiaGraphite` stays disabled because, with the first setting on, it crashes the graphics process when the player leaves full screen. A test keeps them paired.
- **Zero Frontend Framework Overhead:** Plain TypeScript updates the DOM directly and paginates episode lists (12 per page by default) so the app never renders 363 cards at once.
- **Indexed SQLite (WAL Mode):** Runs with `journal_mode=WAL`, `synchronous=NORMAL`, `temp_store=MEMORY`, and indexes on chronological order, release order, eras, collections, video sources, and watch progress.
- **Non-Blocking Database Calls:** Every SQLite query executes inside `tokio::task::spawn_blocking`, keeping scrolling and playback smooth.
- **Small Release Binaries:** Compiled with `opt-level = "z"`, `lto = true`, `codegen-units = 1`, and stripped symbols.
- **Bounded Background Checks:** Daily link checks run at most 6 concurrent requests with an 8-second timeout and a 5 MB payload cap.

## Playing Videos

- Season videos hold many episodes. The app starts at the episode's own time and stops at its end. YouTube may land a few seconds early, and the app leaves it alone: jumping back again and again makes the picture stutter.
- [YouTube's rules](https://developers.google.com/youtube/terms/required-minimum-functionality) do not allow covering or restyling its player, so the app's controls sit below the video and YouTube's title stays. "Next episode" only appears over the video during the credits.
- Netflix and Tubi offer no way for other apps to play or track episodes. The app opens the page and asks whether you finished it.

## Security & Privacy

- **Network Use:** The daily check reads the catalog from GitHub and asks YouTube whether each video still exists. Minifigure pictures load from Rebrickable when you open them. It sends nothing about you or what you watched. Turn it off in **Settings**.
- **Local-First Storage:** Watch history, timestamps, and preferences stay in a local SQLite file on your machine.
- **Strict Content Security Policy:** Only allows scripts and frames from `'self'`, `youtube-nocookie.com`, and `youtube.com`.
- **SSRF Protection:** Remote catalog feeds and timeline imports must use `https://` and block localhost, `.local`, `.internal`, and private IPv4/IPv6 addresses (including IPv4-mapped IPv6 and redirects).
- **Official Domain Allowlist:** External "Watch Elsewhere" buttons only open verified domains (the list is in `providers.rs`).
- **Safe DOM Updates:** Dynamic text uses `textContent` (never `innerHTML`), and YouTube IDs are validated against `^[A-Za-z0-9_-]{11}$`.

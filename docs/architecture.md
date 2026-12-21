# How Spinjitzu Atlas Is Built

Spinjitzu Atlas keeps heavy work (SQLite storage, catalog queries, character progression, and link checks) in Rust and keeps the UI in lightweight vanilla TypeScript rendered inside your operating system's native WebView.

```mermaid
flowchart LR
    UI["Vanilla TypeScript UI (~46 KB gz)"] <-->|Tauri v2 IPC| CMD["commands.rs (Async)"]
    CMD -->|spawn_blocking| DB["db.rs (SQLite WAL)"]
    CMD --> CODEX["codex.rs & encyclopedia.rs"]
    CMD --> IMP["importer.rs"]
    CMD --> VER["verifier.rs"]
    VER -->|Semaphore(6), 8s timeout| YT["YouTube oEmbed / Remote Feed"]
```

## Why It Stays Fast

- **Native OS WebView:** Tauri v2 uses Windows WebView2 or macOS/Linux WebKit instead of bundling a full Chromium browser.
- **Zero Frontend Framework Overhead:** Plain TypeScript updates the DOM directly and paginates episode lists (12 per page by default) so the app never renders 343 cards at once.
- **Indexed SQLite (WAL Mode):** Runs with `journal_mode=WAL`, `synchronous=NORMAL`, `temp_store=MEMORY`, and indexes on chronological order, release order, eras, collections, video sources, and watch progress.
- **Non-Blocking Database Calls:** Every SQLite query executes inside `tokio::task::spawn_blocking`, keeping scrolling and playback smooth.
- **Small Release Binaries:** Compiled with `opt-level = "z"`, `lto = true`, `codegen-units = 1`, and stripped symbols.
- **Bounded Background Checks:** Daily link checks run at most 6 concurrent requests with an 8-second timeout and a 5 MB payload cap.

## Security & Privacy

- **Local-First Storage:** Watch history, timestamps, and preferences stay in a local SQLite file on your machine.
- **Strict Content Security Policy:** Only allows scripts and frames from `'self'`, `youtube-nocookie.com`, and `youtube.com`.
- **SSRF Protection:** Remote catalog feeds and timeline imports must use `https://` and block localhost, `.local`, `.internal`, and private IPv4/IPv6 addresses (including IPv4-mapped IPv6 and redirects).
- **Official Domain Allowlist:** External "Watch Elsewhere" buttons only open verified domains (`youtube.com`, `lego.com`, `netflix.com`, `tubitv.com`, `peacocktv.com`, `primevideo.com`, `tv.apple.com`).
- **Safe DOM Updates:** Dynamic text uses `textContent` (never `innerHTML`), and YouTube IDs are validated against `^[A-Za-z0-9_-]{11}$`.

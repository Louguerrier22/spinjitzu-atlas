# Architecture & Performance

## Overview

Spinjitzu Atlas separates all state, persistence, catalog search, character/minifigure data, mind-map graph assembly, and network I/O into a native Rust backend while keeping the UI in a minimal, zero-framework TypeScript + SVG layer rendered by the OS WebView (WebView2 on Windows, WebKit on macOS/Linux).

```mermaid
flowchart LR
    UI["Vanilla TS UI (~46 KB gz)"] <-->|Tauri v2 IPC| CMD["commands.rs (Async)"]
    CMD -->|spawn_blocking| DB["db.rs (SQLite WAL)"]
    CMD --> CODEX["codex.rs & encyclopedia.rs"]
    CMD --> IMP["importer.rs"]
    CMD --> VER["verifier.rs"]
    VER -->|Bounded Semaphore(6), 8s timeout| YT["YouTube oEmbed / Remote Feed"]
```

## Resource & Speed Optimizations

1. **No Bundled Browser Engine:** Tauri v2 uses the operating system's WebView instead of bundling Chromium/Electron, keeping installer size and idle RAM low.
2. **Zero Frontend Runtime Overhead:** Vanilla TypeScript renders directly to the DOM with bounded pagination (12 items per page by default), avoiding virtual DOM diffing and never mounting 300+ cards at once.
3. **SQLite WAL Mode & Indexes:** Configured with `journal_mode=WAL`, `synchronous=NORMAL`, `temp_store=MEMORY`, and `cache_size=-8000` (~8 MB page cache), plus indexes on `chronological_order`, `release_order`, `era_id`, `collection_id`, `video_sources(episode_id, priority)`, and `watch_progress(last_watched_at)`.
4. **Non-Blocking IPC:** Every SQLite query executes inside `tokio::task::spawn_blocking` so Tauri's async executor and the UI thread stay responsive.
5. **Size-Optimized Rust Release Profile:** `opt-level = "z"`, `lto = true`, `codegen-units = 1`, `panic = "abort"`, `strip = true`.
6. **Bounded Background Maintenance:** Daily broken-link checks use `tokio::sync::Semaphore(6)` with an 8-second request timeout and a 5 MB cap on remote payloads.

## Security Boundaries

- **Strict CSP:** Restricts scripts and iframes to `'self'`, `youtube-nocookie.com`, and `youtube.com`.
- **SSRF Protection:** Remote URLs (catalog feeds and timeline imports) must use `https://` and reject localhost, `.local`, `.internal`, and private/loopback IPv4/IPv6 ranges.
- **Official External Domain Allowlist:** Opening official fallback streaming links validates against an explicit allowlist (`youtube.com`, `lego.com`, `netflix.com`, `tubitv.com`, `peacocktv.com`, `primevideo.com`, `tv.apple.com`).
- **Safe DOM Rendering:** No untrusted strings are passed to `innerHTML`; YouTube video IDs are validated against `^[A-Za-z0-9_-]{11}$`.

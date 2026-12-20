# Spinjitzu Atlas — Design DNA & Threat Model

## 1. Product Brief & Register
- **Subject:** Spinjitzu Atlas — a native, lightweight Rust open-source desktop platform (Tauri v2 + SQLite + zero-framework TypeScript + SVG) for watching, mapping, and exploring the entire LEGO Ninjago universe.
- **Audience:** Ninjago fans rewatching or discovering the full canon (pilots, 15 classic/WildBrain seasons, specials, shorts, miniseries, and *Dragons Rising*) who want one fast, distraction-free tracker and player.
- **Primary Job:** Resume where you left off in one click, browse the complete chronological or release timeline, watch official YouTube episodes (or linked local user-owned files) with accurate compilation timestamp splitting, and keep progress synced in local SQLite.
- **Motion Register:** `product` (150ms–220ms `transform`/`opacity` ease-out transitions only; zero decorative loops, zero autoplay carousels, full `prefers-reduced-motion` support + in-app reduced-motion toggle).

## 2. Rut List (Anti-Patterns to Avoid)
- Generic purple/neon AI gradients, glassmorphism blur layers that burn GPU on low-end Windows laptops, and decorative glows.
- Unbounded DOM grids mounting 300+ episode cards at once (causes jank and high WebView RAM).
- Auto-playing video hero banners or carousels that steal focus and CPU.
- Invented or unofficial reupload links disguised as official sources.
- Desktop-only fixed layouts that break when resized to a 390px snap-pane on Windows.

## 3. Three Directions Considered
1. **Obsidian Theater Rail (Chosen):** Compact left navigation rail (collapses to a bottom/top bar at narrow widths), a single focused "Continue Watching / Up Next" hero card, era progress strip, and paginated 16:9 episode rows with clear availability badges and inline detail drawer. Signature moment: seamless timestamp-segmented compilation player with an unobtrusive 5-second "Up Next" bar.
2. **Horizontal Swimlane Carousel:** Netflix-style multi-row horizontal carousels. Rejected for this product because chronological/release filtering, keyboard navigation, and bounded pagination work much faster and clearer in a structured filterable grid.
3. **Dense Spreadsheet Timeline:** Table-first database layout. Rejected because it loses the modern streaming-service feel and visual era identity.

## 4. Visual Tokens
- **Canvas:** `#0B0D12` (Obsidian Theater)
- **Surface 1:** `#131722` (Elevated Card/Panel)
- **Surface 2:** `#1B2232` (Interactive Hover / Active Surface)
- **Border:** `#262F44` (Subtle structural separator)
- **Text Primary:** `#F1F5F9`
- **Text Secondary:** `#94A3B8`
- **Accent (Single):** `#F5A623` (Spinjitzu Gold)
- **State Colors:** Watched `#22C55E`, In Progress `#F5A623`, Unavailable `#EF4444`, Official Verified `#38BDF8`
- **Typography:** System UI stack (`Segoe UI Variable`, `Inter`, `-apple-system`, `sans-serif`) with `tabular-nums` for episode codes, durations, and timestamps — zero external font downloads, instant first paint.

## 5. Threat Model (Tier 3 Desktop App)
- **Assets:** Local SQLite database (`watch_progress`, `preferences`, `catalog`), user-selected local media paths, external HTTP requests (YouTube oEmbed & optional remote catalog/timeline import URLs).
- **Trust Boundaries:**
  1. WebView UI ↔ Rust IPC commands (`commands.rs`)
  2. Rust HTTP client ↔ External URLs (YouTube oEmbed, user-provided import URLs, remote catalog URLs)
  3. Embedded YouTube IFrame (`youtube-nocookie.com`) ↔ Local app origin
  4. User-provided import files (JSON/CSV/URL) ↔ SQLite writes
- **Abuse Cases & Mitigations:**
  1. **SSRF / arbitrary scheme execution on URL import or external source opening:** Strict `url::Url` parsing requiring `https://` only, blocking localhost/loopback/private IPv4/IPv6 ranges on HTTP fetches, and enforcing an explicit official-domain allowlist when opening external streaming links in the OS browser.
  2. **XSS / script injection via imported catalog titles or notes:** Strict Tauri CSP, zero `innerHTML` with untrusted strings (use `textContent` / safe DOM builders), and strict YouTube video ID regex validation (`^[A-Za-z0-9_-]{11}$`) before constructing any embed URL.
  3. **Memory/disk exhaustion from oversized import payloads or unbounded link verification:** 5 MB hard cap on remote/local import payloads, bounded concurrency (`Semaphore(6)`) with 8-second per-request deadlines for broken-link checks, and parameterized SQLite queries throughout.

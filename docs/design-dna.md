# Spinjitzu Atlas — Design DNA (Unslopped Redesign)

## 1. Visual Direction: Monastery Lacquer & Forged Gold
- **Why this direction:** Replaced generic cold blue-grey Tailwind Slate dark mode (`#0B0D12` / `#131722`) with a warm, tactile palette rooted in Ninjago's physical world: dark Japanese-inspired monastery lacquer, carved cedar, ancient parchment ink, forged Spinjitzu gold, jade energy, and vermilion wax seal.
- **Anti-patterns eliminated:**
  - Zero cold blue SaaS slate or generic `--surface-2` token names.
  - Zero Unicode/emoji dingbats as UI icons — replaced by one cohesive 18×18 inline SVG stroke icon set (`src/icons.ts`).
  - Zero pill-badge spam — status is quiet text, crisp hairlines, and purposeful single-accent highlights.
  - Zero heavy `800`/`900` headings or wide-tracked uppercase labels — display size (`400`–`500` weight) carries hierarchy, sentence case everywhere.
  - Zero identical card grids repeated section after section — Home uses an asymmetric split cinema hero + horizontal continue-watching rail + editorial chapter ledger; Mind Map uses a full-bleed scroll canvas with a docked inspector rail; Catalog uses 16:9 visual episode plates.
  - Zero card bounce/lift animations — only crisp 150ms surface/hairline steps, full `prefers-reduced-motion` support.

## 2. World-Named Tokens
- `--lacquer-deep`: `#0F0D0B` (primary canvas)
- `--monastery-wood`: `#171411` (raised surface)
- `--dojo-stone`: `#201C17` (interactive hover / active surface)
- `--parchment-ink`: `#F3ECE1` (primary text)
- `--temple-ash`: `#A59A8B` (secondary text)
- `--dim-soot`: `#73695D` (tertiary metadata)
- `--hairline-warm`: `rgba(243, 236, 225, 0.09)` (structural borders)
- `--hairline-strong`: `rgba(243, 236, 225, 0.16)` (focused/hover borders)
- `--spinjitzu-gold`: `#E5A93B` (single primary accent)
- `--jade-watched`: `#34B37E` (completed state)
- `--seal-vermilion`: `#D94B3D` (unavailable / broken state)
- `--sky-official`: `#4DA8DA` (verified official YouTube / canon indicator)

## 3. Threat Model (Unchanged & Enforced)
- Strict CSP (`youtube-nocookie.com` / `youtube.com` embeds only, `i.ytimg.com` thumbnails).
- Zero `innerHTML` with untrusted data; strict YouTube ID validation; SSRF + redirect + IPv4-mapped IPv6 validation; official external streaming allowlist; 5 MB remote cap; bounded `Semaphore(6)` verification.

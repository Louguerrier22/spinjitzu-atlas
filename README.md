<div align="center">

<img src="public/assets/brand/logo-mark.png" alt="Spinjitzu Atlas crest" width="110" />

# Spinjitzu Atlas

**A fast, kid-friendly desktop app for watching, tracking, and exploring the entire LEGO Ninjago universe.**

Built with Rust, Tauri v2, SQLite, and vanilla TypeScript. Everything stays on your computer.

![Rust](https://img.shields.io/badge/Rust-Tauri%20v2-orange?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)
![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-blue?style=flat-square)
![Catalog](https://img.shields.io/badge/Catalog-363%20Episodes%20%7C%2016%20Realms-gold?style=flat-square)

<br />

<img src="public/assets/hero/monastery-hero.jpg" alt="Sunlit Monastery of Spinjitzu adventure hub artwork" width="880" />

</div>

---

## What It Does

Spinjitzu Atlas puts every Ninjago season, special, and short into one local app so kids and fans can pick up where they left off without hunting through playlists or losing their place.

| Feature | How It Works |
|---|---|
| **363 Episodes in Order** | Covers all 4 eras and 32 collections from the 2011 Pilots through *Dragons Rising* Season 4. Switch between **Story Order** and **TV Release Order** anytime. |
| **315 Episodes Play in the App** | Plays official English uploads from LEGO's YouTube channel (`youtube-nocookie.com`). Long season compilations are split cleanly by exact chapter timestamps so each episode plays like a standalone video. |
| **Exact Streaming Links** | The other episodes open on their own Netflix or Tubi page, never on a search page. Netflix and Tubi libraries differ by country, and some links need an account. |
| **Link Library** | See and change the links of any episode in **Settings**. Your changes are kept when the built-in list updates, and one click brings the built-in links back. |
| **App-Controlled Theater Player** | Handles Play/Pause, `-10s / +10s` skip, episode-only timeline scrubbing, saved volume and mute, edge-to-edge video fullscreen, and a 5-second Up Next countdown. |
| **First-Start Welcome Walkthrough** | Opens on first launch to let you pick your exact Season and Episode (or check off seasons you already saw) and set your watch style. Replay it anytime from **Settings**. |
| **16 Realms Floating Portals Map** | Explore all 16 Realms across a cosmic sky connected by storyline paths, trigger **The Merge** to watch the realms snap together, show or hide side quests, and zoom into any realm's stepping-stone episode path. |
| **Official Timeline Tree** | Follow the golden Main Story trunk with side quests branching off it, collapsible eras, and one-click buttons to mark a season, or everything up to it, as watched. The **Hero Web** next to it shows who is family, friend or rival. |
| **Minifigure Toybox** | Unlock and level up 23 characters as you watch their episodes, browse voice actors and 28 official LEGO minifigure variants (`njo...` codes and set numbers), and check off minifigures you own in real life. |
| **Picture-Book Universe Codex** | Explore the visual **How Ninjago Works** story tree, illustrated **Big Ideas** cards, Elemental Powers, Legendary Artifacts, and Hero/Villain Teams. |

---

## Live App Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/adventure-hub.png" alt="Spinjitzu Atlas Adventure Hub desktop screenshot" width="420" /><br />
      <strong>Home</strong><br />
      <sub>Resume where you stopped, see what is next, and watch your squad level up.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/episodes.png" alt="Spinjitzu Atlas episode browser with the season rail" width="420" /><br />
      <strong>Episodes</strong><br />
      <sub>Pick a season from the rail. Badges show where each episode plays.</sub>
    </td>
  </tr>
</table>

---

## Inside the Atlas

<table>
  <tr>
    <td width="50%" align="center">
      <img src="public/assets/codex/the-merge.jpg" alt="Sixteen floating realms merging in a starry sky" width="420" /><br />
      <strong>16 Realms Portals &amp; The Merge</strong><br />
      <sub>Follow the story from realm to realm, snap all 16 worlds together, and zoom into stepping-stone episode paths.</sub>
    </td>
    <td width="50%" align="center">
      <img src="public/assets/codex/spinjitzu.jpg" alt="Glowing golden Spinjitzu whirlwind in a sunlit dojo" width="420" /><br />
      <strong>Picture-Book Codex</strong><br />
      <sub>Simple kid-friendly guides explaining Spinjitzu, Source Dragons, the 4 Golden Weapons, and Rising Dragon vs. Shatterspin.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="public/assets/codex/source-dragons.jpg" alt="Seven glowing elemental dragons soaring in the sky" width="420" /><br />
      <strong>Official Timeline Tree</strong><br />
      <sub>Clear Main Story trunk with toggleable Canon Bridges and optional comedy shorts, plus 1-click season catch-up.</sub>
    </td>
    <td width="50%" align="center">
      <img src="public/assets/codex/mechs-and-bounty.jpg" alt="Flying wooden ship and colorful elemental mechs in the clouds" width="420" /><br />
      <strong>Fast &amp; Private Desktop App</strong><br />
      <sub>Runs on your OS WebView with local SQLite storage and a ~40 KB gzipped frontend bundle.</sub>
    </td>
  </tr>
</table>

<div align="center">
  <img src="public/assets/minifigs/energy.jpg" alt="Green Ninja portrait" width="88" />
  <img src="public/assets/minifigs/fire.jpg" alt="Fire Ninja portrait" width="88" />
  <img src="public/assets/minifigs/water.jpg" alt="Water Ninja portrait" width="88" />
  <img src="public/assets/minifigs/lightning.jpg" alt="Lightning Ninja portrait" width="88" />
  <img src="public/assets/minifigs/ice.jpg" alt="Ice Ninja portrait" width="88" />
  <img src="public/assets/minifigs/earth.jpg" alt="Earth Ninja portrait" width="88" />
  <img src="public/assets/minifigs/arin.jpg" alt="Arin portrait" width="88" />
  <img src="public/assets/minifigs/sora.jpg" alt="Sora portrait" width="88" />
  <br />
  <sub>Unlock and level up all 23 characters in the Minifigure Toybox as you watch.</sub>
</div>

---

## Quick Start

### Prerequisites

- **Rust** 1.80+ ([rustup.rs](https://rustup.rs/))
- **Node.js** 20+ ([nodejs.org](https://nodejs.org/))
- **Windows:** WebView2 Runtime (included in Windows 10/11) and MSVC Build Tools
- **macOS:** Xcode Command Line Tools
- **Linux:** `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`

### Run or Build Locally

```bash
# 1. Install frontend packages
npm install

# 2. Launch the desktop app in development mode
npm run tauri dev

# 3. Build an optimized desktop binary and installer
npm run tauri build
```

### Run Tests

```bash
npm run build
npm test
cargo test --manifest-path src-tauri/Cargo.toml
```

---

## Player Shortcuts

| Key | Action |
|---|---|
| `Space` or `K` | Play / Pause |
| `←` / `→` | Rewind or skip ahead 10 seconds |
| `F` | Toggle edge-to-edge video fullscreen |
| `N` | Mark current episode watched and play the next one |
| `Esc` | Exit fullscreen (or close the active modal) |

---

## Guides & Docs

- [How It's Built (Architecture & Speed)](docs/architecture.md)
- [Catalog: Fixing and Adding Episode Links](docs/catalog-schema.md)
- [Importing Your Watch Progress](docs/importing.md)
- [Design DNA & Security](docs/design-dna.md)
- [Contributing Guide](CONTRIBUTING.md)
- [Legal & Fair Play Notice](LEGAL.md)

---

## Legal & Fair Play

Spinjitzu Atlas is an unofficial, non-commercial, MIT-licensed open-source fan companion. **LEGO®, NINJAGO®, the Minifigure, and SPINJITZU® are trademarks of The LEGO Group, which does not sponsor, authorize, or endorse this application.** This app embeds official LEGO YouTube uploads and links to official streaming platforms; it hosts and downloads zero copyrighted videos or official LEGO logos. See [LEGAL.md](LEGAL.md) for full details.

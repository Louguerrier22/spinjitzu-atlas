<div align="center">

<img src="public/assets/brand/logo-mark.png" alt="" width="96" />

# Spinjitzu Atlas

**Every LEGO Ninjago episode, in the right order, in one app.**

Pick up where you left off. Watch your heroes level up. Never lose your place again.

<img src="docs/screenshots/home.gif" alt="The home screen: minifigure ninjas training around the monastery beside the Tornado of Creation" width="760" />

![Episodes](https://img.shields.io/badge/episodes-363-f59e0b?style=for-the-badge)
![Realms](https://img.shields.io/badge/realms-16-7c3aed?style=for-the-badge)
![Heroes and villains](https://img.shields.io/badge/characters-23-dc2626?style=for-the-badge)
![Minifigures](https://img.shields.io/badge/minifigures-1%2C075-2563eb?style=for-the-badge)
![License](https://img.shields.io/badge/license-MIT-15803d?style=for-the-badge)

[What it does](#what-it-does) · [Where episodes play](#where-episodes-play) · [Install](#install) · [For parents](#for-parents) · [Help out](#help-out)

</div>

---

Ninjago has 19 seasons, plus specials and shorts, spread over YouTube, Netflix and Tubi. Working out what comes next is harder than beating the Overlord.

Spinjitzu Atlas puts all of it in one place, from the 2011 pilots to *Dragons Rising* Season 4, and remembers exactly where you stopped.

## What it does

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/player.gif" alt="Eight tornadoes, one for each hero, gather, grow and burst into an episode, with the player controls below" />
      <h3>Ninja, go!</h3>
      Most episodes play right in the app. Skip, jump back 10 seconds, go full screen, and let the next one start by itself.
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/heroes.gif" alt="Kai, Nya and Lloyd spinning out of red, blue and green tornadoes" />
      <h3>Heroes unlock as you watch</h3>
      All 23 characters spin in with their own element. Watch their episodes to level them up.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/screenshots/merge.gif" alt="Sixteen realm portals pulled together by a giant tornado" />
      <h3>Set off The Merge</h3>
      Travel a map of all 16 realms, or press one button and smash them together. Step into any realm to find its episodes.
    </td>
    <td valign="top">
      <img src="docs/screenshots/season.gif" alt="A full-screen rainbow tornado celebrating a finished season" />
      <h3>Finish a season in style</h3>
      Tick off the last episode and all five elements show up to celebrate.
    </td>
  </tr>
</table>

### And the rest

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/episodes.png" alt="Episode browser with a row of seasons and episode cards" /></td>
    <td width="50%"><img src="docs/screenshots/timeline.png" alt="Timeline of seasons with a side quest branching off" /></td>
  </tr>
  <tr>
    <td valign="top"><b>Find anything fast.</b> Choose a season, search, or show only what you have not seen. Switch between story order and release order.</td>
    <td valign="top"><b>See the whole story.</b> One timeline from start to finish, with the side quests marked so you can skip them.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/codex.png" alt="The Codex showing each Spinjitzu tornado, with the Tornado of Creation spinning" /></td>
    <td><img src="docs/screenshots/links.png" alt="Editor for the links of one episode" /></td>
  </tr>
  <tr>
    <td valign="top"><b>Understand it all.</b> Spinjitzu, weapons, powers, dragons, villains and places in plain words, with one search box and links to the episodes.</td>
    <td valign="top"><b>Fix a link yourself.</b> Change where any episode opens. Your version stays, and one click brings the original back.</td>
  </tr>
</table>

**Make the entrance yours.** Wind, a crash and thunder play as an episode opens. In Settings you can record your own “Ninja, go!”, pick a sound, or turn them off.

**Track your LEGO too.** The Toybox lists all 1,075 Ninjago minifigures from 2011 to 2026, with pictures and the sets they came in. Star the ones you own and see what is missing.

## Where episodes play

| | Episodes | What happens |
|---|---:|---|
| **Inside the app** | 326 | Plays LEGO's own YouTube videos |
| **Netflix or Tubi** | 37 | Opens the page of that exact episode, never a search |

<img src="docs/screenshots/services.png" alt="Choosing Netflix first, Tubi second and YouTube as the backup" width="560" />

**Already pay for Netflix, or prefer Tubi?** Tell the app in the welcome tour or in Settings, favourite first. Play then opens that service at the right episode, and YouTube steps in when it is not there. A video file of your own always comes first. You can also switch for one episode with the buttons at the top of the player.

Services open in your browser, where you are already signed in, so the app never sees a password. Netflix needs an account, and what each service offers depends on your country.

When LEGO adds or moves a video, we update [one list](catalog/atlas-catalog.json) and the app picks it up within a day. Your progress and your own links are not touched.

## Install

There is no ready-made download yet, so for now you build it yourself. It takes a few minutes.

1. Install [Rust](https://rustup.rs/) and [Node.js 20 or newer](https://nodejs.org/). Then add what your system needs:
   - **Windows:** the Microsoft C++ Build Tools
   - **macOS:** the Xcode Command Line Tools
   - **Linux:** `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev` and `librsvg2-dev`
2. Get the code and build it:

   ```bash
   git clone https://github.com/Louguerrier22/spinjitzu-atlas.git
   cd spinjitzu-atlas
   npm install
   npm run tauri build
   ```

3. The app and its installer are in `src-tauri/target/release`.

Already watched a few seasons? The welcome tour asks where you are and catches you up. You can also [import a list](docs/importing.md).

### Player shortcuts

| Key | What it does |
|---|---|
| `Space` or `K` | Play or pause |
| `←` `→` or `J` `L` | Back or forward 10 seconds |
| `↑` `↓` | Volume up or down |
| `M` | Mute or unmute |
| `0` to `9` | Jump to a part of the episode: `5` is halfway |
| `Home` `End` | Go to the start or the end |
| `N` `P` | Next or previous episode |
| `W` | Mark as watched, or undo it |
| `F` | Full screen on or off |
| `Esc` | Cancel the next episode, leave full screen, or close |
| `?` | Show these keys in the app |

`Tab` reaches every button, and the app starts on Play. The same keys work for YouTube videos and your own files.

## For parents

- **No account, and nothing about your child is sent to us.** Watch history stays in a file on your computer.
- **Only official videos.** The app refuses videos that are not from LEGO or its partners.
- **YouTube is still YouTube.** Videos come from YouTube's privacy-enhanced player. YouTube shows its own title and logo, and decides whether to show ads.
- **Minifigure pictures** load from [Rebrickable](https://rebrickable.com/), a LEGO fan database.
- **Too much spinning?** Turn on Calm mode in Settings and the animations stop. The app also follows your computer's reduced-motion setting.

## Help out

Found a dead link or a missing episode? That is the most useful thing you can fix, and it needs no programming: [here is how](docs/catalog-schema.md).

For code, start with [how it is built](docs/architecture.md), [the design guide](docs/design-dna.md) and [the ground rules](CONTRIBUTING.md). To try changes in a browser with the full catalog, run:

```bash
npm install
npm run dev
```

It is made with Rust, Tauri, SQLite and plain TypeScript. Even the tornado is drawn by [one small file](src/ui/spinjitzu.ts).

## The small print

Spinjitzu Atlas is an unofficial, free, [MIT-licensed](LICENSE) fan project. LEGO®, NINJAGO®, the Minifigure and SPINJITZU® are trademarks of the LEGO Group, which does not sponsor, authorize or endorse it. The app hosts and downloads no episodes. Minifigure data comes from [Rebrickable](https://rebrickable.com/downloads/). More in [LEGAL.md](LEGAL.md).

The home page minifigures are built from [LDraw](https://library.ldraw.org) parts. See [Credits](docs/credits.md) for them and for the sounds.

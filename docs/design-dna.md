# Spinjitzu Atlas — Design DNA (Playful Kid-Friendly LEGO Ninjago Adventure Hub)

## 1. Visual Concept Selection
Three distinct playful LEGO Ninjago game UI concepts were generated with Nano Banana and archived in `docs/concepts/`:
1. `docs/concepts/concept-1-monastery-hub.jpg` — **Sunny Monastery Hub (Primary Shell & Home Hub):** Warm sunlit LEGO baseplate canvas, interlocking colorful LEGO-brick top navigation tabs, blue-sky Monastery Hero Banner with glossy 3D golden `PLAY NEXT QUEST` button, 4 brick-bordered Era Adventure Worlds, and bottom Minifigure Collector Shelf.
2. `docs/concepts/concept-2-dojo-arcade.jpg` — **Toybox & Dojo Arcade (Adopted for Minifigure Blister Cards & Rank HUD):** Collectible elemental blister-pack cards with interactive `OWNED ★` toggles and live Stud Coins / Ninja Rank progression.
3. `docs/concepts/concept-3-dragon-adventure.jpg` — **Floating Island Quest Map (Adopted for Interactive Mind Map):** Sunlit sky-blue & golden cloud Quest Map canvas with dotted golden adventure trails and docked right-hand Collectible Card Inspector.

## 2. Split Asset Architecture (`public/assets/`)
All generated artwork is resized and compressed (~780 KB total across 14 files) so the desktop binary remains fast and lightweight:
- `public/assets/hero/monastery-hero.jpg` — Sunlit brick-built mountain monastery hero banner
- `public/assets/eras/era-{classic,oni,wildbrain,dragons-rising}.jpg` — 4 Era Adventure World banners
- `public/assets/minifigs/{fire,lightning,ice,earth,energy,water,master,dragon,villain}.jpg` — Split 1:1 minifigure collector card portraits

## 3. Current System (December 2026 polish)
- **Kept:** daylight baseplate, brick-edged buttons, the monastery hero, one colour for each section.
- **Type:** Rubik (bundled, SIL Open Font License). Its rounded square letters look like toy blocks. One family, weights 400 to 800.
- **Colour roles:** gold is the one main action on a screen, green means watched, red marks the selected item, blue opens something outside the app. Section colours only appear in the navigation.
- **Icons:** one line set in `src/icons.ts`. No emoji in the interface.
- **Phone:** five tabs at the bottom, the realm map becomes a grid, tables of filters stack.
- **Player:** the deck sits under the video, with one gold play button and no second one on the picture. The badges at the top show which service is playing and switch between them.
- **Lane:** reuse. New screens come from `src/ui/components.ts` before any new CSS.
- **Codex:** one search box over everything, section tabs that wrap so all are visible, and plain cards with an episode button. The Spinjitzu section is a picker with one live tornado on a night-blue stage, so pale tornadoes stay visible. The data lives in `src/data/codex/` and its sources in `docs/codex-sources.md`.

## 4. Motion
- **Episode entrance:** eight tornadoes, one for each hero (Kai, Jay, Nya, Zane, Cole, Lloyd, Master Wu, Lord Garmadon), race around and bounce off each other while the video loads. Once it is ready they pull back to the edges, aim at the centre, charge towards the viewer and crash. The Tornado of Creation, a white-gold cone as in the show, erupts and bursts into the episode, which waits paused until then. Sounds follow the same timing (`src/player/entranceSound.ts`). With reduced motion on, the cover only fades.
- **Home scene:** `src/views/monastery.ts` moves real minifigure pictures (`src/ui/ninja.ts`) through short routines. It draws 40 times a second and stops when it is off screen or behind a dialog.
- **Signature: the Spinjitzu tornado** (`src/ui/spinjitzu.ts`), drawn live on the graphics card in any set of colours (`src/ui/spinjitzuShader.ts`). It always means something: a video is loading, a hero arrives in the colour of their element, an episode is marked watched, a season is finished (all five elements, full screen), the realms merge.
- Register: brand. The tornado and page entrances may run up to a second. They never block a click, except that a video loads behind one.
- Presses, hovers and dialogs stay at 150 to 240 ms.
- The tornado stops drawing when it is off screen. Calm mode and the system's reduced-motion setting show one still picture or skip it.

## 5. Interaction & Resource Budget
- No frontend framework: TypeScript, CSS and SVG, about 60 KB gzipped plus a 35 KB font.
- Touch targets are at least 44 px, small buttons in dense rows 38 px. Everything works from the keyboard.

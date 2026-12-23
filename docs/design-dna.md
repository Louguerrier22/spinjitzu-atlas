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
- **Lane:** reuse. New screens come from `src/ui/components.ts` before any new CSS.

## 4. Motion
- 150 ms for presses and hovers, 240 ms for dialogs, page entrances and The Merge. Only `transform`, `scale` and `opacity` move.
- **Signature moment:** marking something watched pops ten LEGO studs from the button.
- Calm mode and the system's reduced-motion setting switch all of it off.

## 5. Interaction & Resource Budget
- No frontend framework: TypeScript, CSS and SVG, about 40 KB gzipped plus a 35 KB font.
- Touch targets are at least 44 px, small buttons in dense rows 38 px. Everything works from the keyboard.

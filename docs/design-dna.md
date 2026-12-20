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

## 3. Interaction & Resource Budget
- Zero frontend frameworks (vanilla TypeScript + CSS + SVG, ~25 KB gzipped JS/CSS).
- Tactile 3D LEGO-brick button press physics (`translateY(2px)` on `:active`), full `prefers-reduced-motion` support, keyboard-accessible SVG Quest Map nodes, and >= 44px kid-friendly touch/click targets.

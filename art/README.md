# Artwork sources

- `ninjas/` builds the home page minifigures. Serve the folder with [three.js](https://threejs.org) and the [LDraw library](https://library.ldraw.org), then call `bake()` in `sprites.js`. It returns the picture sheet (`public/assets/hero/ninjas.webp`) and its map (`src/data/ninjaSprites.json`).
- `icon.py` draws the shield logo. It writes `logo.svg` and a simpler `logo-small.svg` for sizes up to 32 pixels.

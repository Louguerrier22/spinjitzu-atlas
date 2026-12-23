# Contributing to Spinjitzu Atlas

Contributions are welcome for catalog corrections, verified official YouTube sources, character entries, UI accessibility improvements, and cross-platform polish.

## Ground Rules

1. **Official sources only:** Never submit unofficial reupload channels, pirated links, or video files. Only official LEGO / WildBrain / Cartoon Network / Netflix After School / Peacock Kids YouTube IDs are accepted.
2. **Keep it fast and lightweight:** Avoid adding heavy frontend frameworks or unnecessary runtime dependencies.
3. **Test before opening a PR:**
   - `npm run build && npm test`
   - `cargo test --manifest-path src-tauri/Cargo.toml`

## Fixing or Adding Episode Links

Follow [the catalog guide](docs/catalog-schema.md).

## Adding Characters

Update `src-tauri/src/encyclopedia.rs` with verified English voice actors, then add or update tests in `src-tauri/tests/core_tests.rs`. Add the hero's name to `scripts/minifigure-tools.mjs` so their minifigures are found.

## Minifigures

Do not edit `catalog/minifigures.json` by hand. Run `npm run minifigures:update` to get the newest list from Rebrickable. A mistake in a name or set is best fixed on Rebrickable itself.

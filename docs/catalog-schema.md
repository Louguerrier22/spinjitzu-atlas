# Catalog & Official Source Schema

## Built-In Universe Data

On first launch, `src-tauri/src/catalog.rs` seeds your local SQLite database with:

- **4 Eras:** Classic (*Masters of Spinjitzu*), The Oni Trilogy, WildBrain Era (*Ninjago*), and *Dragons Rising*.
- **31 Collections & 343 Episodes:** Pilots, Seasons 1–15, *Dragons Rising* Seasons 1–3, specials (*Day of the Departed*, *The Island*), miniseries (*Decoded*), and shorts (*2011 Mini-Movies*, *Chen's Chair*, *Tall Tales*, *Wu's Teas*, *Tales from the Monastery of Spinjitzu*, *Prime Empire Original Shorts*, *The Virtues of Spinjitzu*, *The Elemental Mechs*).
- **200+ Live-Verified Official LEGO YouTube Sources:** Pre-seeded with exact `[start_sec, end_sec]` chapter splits for full-season compilations and standalone full episodes.
- **Dual Ordering:** Every episode stores both `chronological_order` (story order) and `release_order` (original TV air date).

## Optional Remote Catalog Feed

In **Settings (⚙️)**, you can add an optional HTTPS JSON feed URL to pull newly verified official YouTube sources during daily maintenance:

```json
{
  "schema_version": 1,
  "updated_at": "2026-12-20T00:00:00Z",
  "sources": [
    {
      "id": "official-pilots-e01-caQEkGE7w4Y",
      "episode_id": "pilots-e01",
      "youtube_id": "caQEkGE7w4Y",
      "channel_name": "LEGO",
      "language": "en",
      "is_official": true,
      "is_compilation": true,
      "start_sec": 0,
      "end_sec": 660,
      "status": "available",
      "last_verified_at": null,
      "priority": 100
    }
  ]
}
```

## Official Source Rules

1. `youtube_id` must match `^[A-Za-z0-9_-]{11}$`.
2. `channel_name` must match the official allowlist (`LEGO`, `WildBrain`, `WildBrain Kids`, `Cartoon Network`, `Netflix After School`, `Peacock Kids`, `Ninjago`).
3. Daily checks query `https://www.youtube.com/oembed` and mark removed, private, or unofficial videos as `broken`.
4. English (`language: "en"`) official uploads always take priority over other languages.

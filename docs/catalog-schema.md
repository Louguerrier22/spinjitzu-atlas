# Catalog & Source Schema

## Built-In Universe Coverage

The embedded catalog (`src-tauri/src/catalog.rs`) seeds SQLite on first run with:

- **4 Eras:** Classic (*Masters of Spinjitzu*), The Oni Trilogy, WildBrain Era (*Ninjago*), and *Dragons Rising*.
- **27 Collections:** Pilots, Seasons 1–15, *Dragons Rising* Seasons 1–3, specials (*Day of the Departed*, *The Island*), miniseries (*Decoded*), and canonical/semi-canonical/non-canonical shorts (*2011 Mini-Movies*, *Chen's Chair*, *Tall Tales*, *Wu's Teas*, *Tales from the Monastery of Spinjitzu*, *Prime Empire Original Shorts*, *The Virtues of Spinjitzu*, *The Elemental Mechs*).
- **Dual Ordering:** Every episode carries both `chronological_order` (story order) and `release_order` (computed from original air dates).

## Remote Official Catalog Feed Schema

In **Settings**, you may configure an optional HTTPS JSON feed URL to sync verified official YouTube sources automatically during daily maintenance:

```json
{
  "schema_version": 1,
  "updated_at": "2026-12-20T00:00:00Z",
  "sources": [
    {
      "id": "lego-yt-pilots-e01",
      "episode_id": "pilots-e01",
      "youtube_id": "11CharYtId_",
      "channel_name": "LEGO",
      "language": "en",
      "is_official": true,
      "is_compilation": true,
      "start_sec": 0,
      "end_sec": 660,
      "status": "available",
      "last_verified_at": null,
      "priority": 10
    }
  ]
}
```

### Verification Rules

1. `youtube_id` must match `^[A-Za-z0-9_-]{11}$`.
2. `channel_name` must match the official allowlist (`LEGO`, `WildBrain`, `WildBrain Kids`, `Cartoon Network`, `Netflix After School`, `Peacock Kids`, `Ninjago`).
3. Daily verification queries `https://www.youtube.com/oembed` and marks any removed, private, or unofficial video as `broken`.
4. English (`language: "en"`) official sources always sort ahead of other languages.

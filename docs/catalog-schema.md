# The Episode Catalog

Every era, season, episode and link lives in one file: [`catalog/atlas-catalog.json`](../catalog/atlas-catalog.json).

- The app is built with a copy of it, so it works offline.
- Once a day the app reads the newest copy from the `main` branch on GitHub. A copy with a higher `revision` replaces the built-in one.
- Watch progress, local video files and links people changed themselves are kept.

## Update the Links for Everyone

**From the app.** Fix links in **Settings → Open link library**, click **Copy my changes**, save the text as a file, then run:

```bash
npm run catalog:apply -- my-changes.json
```

This merges the changes and raises `revision`. Check the diff, run the tests and push to `main`.

**By hand.** Edit the file, then raise `revision` (the format is `YYYYMMDDNN`). Without a higher number, no app picks up the change.

## Episode Format

```json
{
  "id": "dr_s01-e01",
  "title": "The Merge: Part 1",
  "aired": "2023-06-01",
  "youtube": [{ "id": "caQEkGE7w4Y", "start": 660, "end": 1320 }],
  "streams": [
    { "on": "netflix", "id": "81610718" },
    { "on": "tubi", "id": "200326811", "note": "First half of this double episode" }
  ]
}
```

| Field | Meaning |
|---|---|
| `id` | Never change it: watch progress and personal links are tied to it. A new episode gets a new one |
| `duration_sec` | Only when it differs from the season's usual length |
| `youtube` | Plays inside the app. `start` and `end` cut one episode out of a long video. Add `"regional": true` when the video is missing in many countries |
| `streams` | Opens in the browser. `netflix`, `tubi` and `youtube` take an `id`. `prime`, `peacock`, `apple`, `pluto`, `crave`, `roku`, `itvx` and `lego` take a full `url` |

Episodes play in the order they are listed, so moving one is safe as long as its `id` stays the same. Progress of an episode that is removed is stored and comes back if the episode does. `story_rank` sets a season's place in story order. Release order comes from the `aired` dates.

## Rules the App Enforces

1. YouTube IDs match `^[A-Za-z0-9_-]{11}$`, and the daily check marks a video as broken when it is gone or not on an official channel (`LEGO`, `WildBrain`, `Cartoon Network`, `Netflix After School`, `Peacock Kids`, `Ninjago`).
2. Streaming links must be `https://` episode pages on the services listed above, never search or home pages. A `revision` dated in the future is refused. One bad entry rejects the whole update, and the app keeps the catalog it has.
3. Every episode needs at least one link, and two episodes never share a page. The tests check both.

## Extra Catalog Address

**Settings → Use another catalog as well** reads a second file in this format after the main one. The older `schema_version: 1` source list still works there.

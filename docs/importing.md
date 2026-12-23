# Importing & Backing Up Your Watch Progress

Open **Settings** in the top-right corner of Spinjitzu Atlas, then **Back up or import watch history**, to import progress from the Ninjago Timeline site, paste a JSON/CSV backup, or export your current history.

> **Tip:** If you are just catching up manually, use **Settings → Run the tour again → Pick my spot** to pick your exact Season and Episode from a dropdown instead of formatting a file.

## Supported Import Formats

### 1. Timeline JSON (Progress + Official Sources)

```json
{
  "timeline": [
    {
      "code": "PE01",
      "watched": true,
      "position_sec": 660,
      "youtube_id": "caQEkGE7w4Y",
      "channel_name": "LEGO",
      "language": "en",
      "start_sec": 0,
      "end_sec": 660
    },
    {
      "code": "S01E01",
      "watched": true
    }
  ]
}
```

### 2. Simple Watched List JSON

```json
{
  "watched": ["PE01", "PE02", "S01E01", "Rise of the Snakes"]
}
```

### 3. Browser `localStorage` Export

```json
{
  "PE01": true,
  "S01E01": true,
  "S01E02": 420
}
```

### 4. CSV

```csv
code,watched,position_sec
PE01,true,660
S01E01,true,1320
S01E02,false,310
```

## How Episodes Match

Spinjitzu Atlas matches entries case-insensitively by episode ID (`s01-e01`), episode code (`S01E01`, `PE01`, `DR1E01`), or exact episode title. Unrecognized rows are skipped and reported without cancelling the rest of the import.

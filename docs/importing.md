# Importing from the Ninjago Timeline Site

Open **Import & Health** in Spinjitzu Atlas to migrate your watch progress and verified official YouTube sources.

## Supported Formats

### 1. Spinjitzu Atlas / Timeline JSON

```json
{
  "timeline": [
    {
      "code": "PE01",
      "watched": true,
      "position_sec": 660,
      "youtube_id": "11CharYtId_",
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

### 2. Watched List JSON

```json
{
  "watched": ["PE01", "PE02", "S01E01", "Rise of the Snakes"]
}
```

### 3. Browser `localStorage` Map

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

## Episode Matching

Entries are matched case-insensitively by `episode_id` (e.g., `s01-e01`), episode `code` (e.g., `S01E01`, `PE01`, `DR1E01`), or exact episode `title`. Unmatched entries are counted in the import report without failing the import.

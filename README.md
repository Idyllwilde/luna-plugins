# Idyllwilde's TidaLuna plugins

Plugins for the [TidaLuna](https://github.com/Inrixia/TidaLuna) TIDAL client mod.

**Install:** Luna Settings → Plugin Store → add this store:

```
https://github.com/Idyllwilde/luna-plugins/releases/download/latest/store.json
```

## Collections

Your album Collections from the Spicetify *Collections* app, inside TIDAL, with its own entry in
TIDAL's sidebar. Reads the same GitHub gist the Spicetify app and its web version sync to: folder
tree, sub-collections, sort (custom, release date, artist, title). Every album is matched to TIDAL
(title + artist + year, cached) and shows TIDAL's cover; click to open it, ▶ to play. Albums TIDAL
doesn't have are dimmed and open a TIDAL search. With a GitHub token (gist scope) in its settings
you can drag albums to reorder them and remove them; the Spicetify app merges those edits.

## Lucky LP

Plays a random album from your collections (all of them, or the ones you switch on in its
settings), skipping the last 25 picks. Sidebar → **Lucky LP**, **Ctrl+Shift+L**, or the 🎲 button
on a collection to pick from just that one.

## Development

```sh
corepack enable && pnpm install
pnpm run watch   # DEV store appears in Luna Settings → Plugin Store
```

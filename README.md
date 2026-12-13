# Idyllwilde's TidaLuna plugins

Plugins for the [TidaLuna](https://github.com/Inrixia/TidaLuna) TIDAL client mod.

**Install:** Luna Settings → Plugin Store → add this store:

```
https://github.com/Idyllwilde/luna-plugins/releases/download/latest/store.json
```

## Lucky LP

Plays a random album from your TIDAL *My Collection* and opens its page, like the LuckyLP
Spicetify extension. Profile menu → **Lucky LP**, or **Ctrl+Shift+L**. Avoids the last 25 picks
(configurable).

## Collections

Your album Collections from the Spicetify *Collections* app, inside TIDAL. Reads the same GitHub
gist the Spicetify app and its web version sync to (read-only), shows the folder tree and each
collection's albums, and matches every album to TIDAL (title + artist + year; cached). Click a cover
to open the album, ▶ to play it. Albums TIDAL doesn't have are dimmed. Profile menu →
**Collections**, or **Ctrl+Shift+O**. Edit collections in Spotify or on the web version for now.

## Development

```sh
corepack enable && pnpm install
pnpm run watch   # DEV store appears in Luna Settings → Plugin Store
```

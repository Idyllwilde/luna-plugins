import { deepAlbums, fetchGist, flattenCollections, parseAlbumIndex, parseCollections } from "./gist";
import { store } from "./store";
import { matchAlbum, playAlbum } from "./tidal";

const flatten = flattenCollections;

/** Every album Lucky LP may pick: the chosen collections (with their sub-collections), or all of them. */
export async function luckyPool(fromUri?: string): Promise<string[]> {
	if (!store.cache) await fetchGist();
	const all = flatten(parseCollections(store.cache?.collections ?? ""));
	const sources = fromUri ? [fromUri] : store.luckySources;
	const chosen = sources.length ? all.filter((c) => sources.includes(c.uri)) : all;
	return [...new Set(chosen.flatMap((c) => deepAlbums(c)))];
}

/** Plays a random album TIDAL has. Returns its title, or throws. */
export async function luckyLP(fromUri?: string): Promise<string> {
	fetchGist().catch(() => {}); // refresh in the background for next time
	const pool = await luckyPool(fromUri);
	if (!pool.length) throw new Error("No albums in your collections yet.");
	const index = parseAlbumIndex(store.cache?.albums ?? "");
	const recent = new Set(store.luckyRecent);
	let candidates = pool.filter((u) => !recent.has(u) && store.matches[u] !== "");
	if (!candidates.length) candidates = pool;

	for (let tries = 0; tries < 10 && candidates.length; tries++) {
		const uri = candidates.splice(Math.floor(Math.random() * candidates.length), 1)[0];
		const id = await matchAlbum(uri, index[uri]);
		if (!id) continue;
		store.luckyRecent = [uri, ...store.luckyRecent].slice(0, store.luckyAvoidRecent);
		await playAlbum(id);
		return index[uri]?.t ?? "album";
	}
	throw new Error("Couldn't find any of the picked albums on TIDAL, try again.");
}

export const DICE_ICON =
	'<path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm0 2v14h14V5H5zm3 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm8 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 10.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM8 14.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm8 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z"/>';
export const COLLECTIONS_ICON =
	'<circle cx="14" cy="13" r="8" opacity="0.35"/><circle cx="10" cy="11" r="8"/><circle cx="10" cy="11" r="3" fill="var(--wave-color-solid-base-fill, #000)"/><circle cx="10" cy="11" r="1.1"/>';

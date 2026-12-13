// TIDAL side: find albums, open them, play them.
import { getRouter, redux, TidalApi } from "@luna/lib";

import type { AlbumInfo } from "./gist";
import { store } from "./store";

const RETRY_MISS_DAYS = 7;

export const norm = (s: string) =>
	String(s || "")
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/\s*[([](deluxe|expanded|remaster(ed)?|\d{4} remaster|anniversary|bonus|edition)[^)\]]*[)\]]/gi, "")
		.replace(/\s*-\s*(\d{4}\s+)?remaster(ed)?.*$/i, "")
		.replace(/&/g, " and ")
		.replace(/[^a-z0-9]+/g, " ")
		.trim();

export const coverUrl = (cover: string | undefined, size = 320) =>
	cover ? `https://resources.tidal.com/images/${cover.replace(/-/g, "/")}/${size}x${size}.jpg` : undefined;

type V1Album = { id: number; title: string; cover?: string; releaseDate?: string; artists?: { name: string }[] };

async function searchAlbums(query: string): Promise<V1Album[]> {
	const url = `https://desktop.tidal.com/v1/search?query=${encodeURIComponent(query)}&types=ALBUMS&limit=15&${TidalApi.queryArgs()}`;
	const res = await TidalApi.fetch<{ albums?: { items?: V1Album[] } }>(url);
	return res?.albums?.items ?? [];
}

function pick(info: AlbumInfo, items: V1Album[]): V1Album | undefined {
	const title = norm(info.t);
	const artists = info.a.split(",").map((a) => norm(a)).filter(Boolean);
	const year = info.d?.slice(0, 4);
	const scored = items
		.map((a) => {
			const t = norm(a.title);
			const names = (a.artists ?? []).map((x) => norm(x.name));
			let score = 0;
			if (t === title) score += 10;
			else if (t.startsWith(title) || title.startsWith(t)) score += 5;
			if (names.some((n) => artists.includes(n))) score += 6;
			if (year && a.releaseDate?.startsWith(year)) score += 2;
			return { a, score };
		})
		.filter((x) => x.score >= 15) // title and artist must both fit
		.sort((x, y) => y.score - x.score);
	return scored[0]?.a;
}

/** TIDAL album id, "" if TIDAL doesn't have it, undefined if it can't be tried (no metadata yet). */
export async function matchAlbum(uri: string, info: AlbumInfo | undefined): Promise<string | undefined> {
	if (store.matches[uri]) return store.matches[uri];
	const missedAt = Date.parse(store.misses[uri] ?? "");
	if (Number.isFinite(missedAt) && Date.now() - missedAt < RETRY_MISS_DAYS * 86400_000) return "";
	if (!info?.t) return undefined;

	const first = info.a.split(",")[0]?.trim() ?? "";
	let best = pick(info, await searchAlbums(`${first} ${info.t}`));
	if (!best) best = pick(info, await searchAlbums(info.t.replace(/\s*[([].*?[)\]]/g, "")));

	if (best) {
		store.matches = { ...store.matches, [uri]: String(best.id) };
		if (best.cover) store.covers = { ...store.covers, [uri]: best.cover };
		const { [uri]: _drop, ...rest } = store.misses;
		store.misses = rest;
		return String(best.id);
	}
	store.matches = { ...store.matches, [uri]: "" };
	store.misses = { ...store.misses, [uri]: new Date().toISOString() };
	return "";
}

export function navigate(path: string) {
	const router = getRouter();
	if (router) return void router.navigate(path);
	const [pathname, search = ""] = path.split("?");
	redux.actions["router/PUSH"]({ pathname, search: search ? `?${search}` : "", replace: false });
}

export const openAlbum = (id: string) => navigate(`/album/${id}`);
export const searchOnTidal = (info?: AlbumInfo) => info && navigate(`/search?q=${encodeURIComponent(`${info.a.split(",")[0]} ${info.t}`)}`);

/** Opens the album page and plays it from the first track. */
export async function playAlbum(albumId: string) {
	const items = await TidalApi.albumItems(albumId);
	const mediaItemIds = (items ?? []).map((i) => i.item?.id).filter((id): id is number => id !== undefined);
	if (mediaItemIds.length === 0) throw new Error(`Album ${albumId} has no playable tracks`);
	openAlbum(albumId);
	redux.actions["playQueue/ADD_NOW"]({ context: { type: "album", id: albumId }, mediaItemIds, fromIndex: 0, overwritePlayQueue: true });
}

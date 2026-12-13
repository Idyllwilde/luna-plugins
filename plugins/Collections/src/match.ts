// Finds the TIDAL album for a Spotify album from its title, artists and release year.
import { redux, TidalApi } from "@luna/lib";

import type { AlbumInfo } from "./gist";
import { storage } from "./storage";

const RETRY_MISS_DAYS = 7;

export const norm = (s: string) =>
	String(s || "")
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/\s*[([](deluxe|expanded|remaster(ed)?|\d{4} remaster|anniversary|bonus)[^)\]]*[)\]]/gi, "")
		.replace(/\s*-\s*(\d{4}\s+)?remaster(ed)?.*$/i, "")
		.replace(/&/g, " and ")
		.replace(/[^a-z0-9]+/g, " ")
		.trim();

type SearchAlbum = { id: string; type: string; attributes?: { title?: string; releaseDate?: string } };

async function searchAlbums(query: string): Promise<SearchAlbum[]> {
	const countryCode = redux.store.getState().session.countryCode;
	const { data, response } = await TidalApi.openApi.GET("/searchResults/{id}/relationships/albums", {
		params: { path: { id: query }, query: { countryCode, include: ["albums"] } as never },
	});
	if (!response.ok) throw new Error(`search ${response.status}`);
	const ids = new Set((data?.data ?? []).slice(0, 10).map((d: { id: string }) => String(d.id)));
	return ((data as { included?: SearchAlbum[] })?.included ?? []).filter((x) => x.type === "albums" && ids.has(String(x.id)));
}

/** TIDAL album id, "" if TIDAL doesn't have it, undefined if not tried (yet). */
export async function matchAlbum(uri: string, info: AlbumInfo | undefined): Promise<string | undefined> {
	if (uri in storage.matches && storage.matches[uri] !== "") return storage.matches[uri];
	const missedAt = Date.parse(storage.misses[uri] ?? "");
	if (Number.isFinite(missedAt) && Date.now() - missedAt < RETRY_MISS_DAYS * 86400_000) return "";
	if (!info?.t) return undefined;

	const firstArtist = info.a.split(",")[0]?.trim() ?? "";
	const year = info.d?.slice(0, 4);
	const candidates = (await searchAlbums(`${firstArtist} ${info.t}`)).filter((c) => norm(c.attributes?.title ?? "") === norm(info.t));
	const best = candidates.find((c) => year && c.attributes?.releaseDate?.startsWith(year)) ?? candidates[0];

	if (best) {
		storage.matches = { ...storage.matches, [uri]: String(best.id) };
		const { [uri]: _, ...rest } = storage.misses;
		storage.misses = rest;
		return String(best.id);
	}
	storage.matches = { ...storage.matches, [uri]: "" };
	storage.misses = { ...storage.misses, [uri]: new Date().toISOString() };
	return "";
}

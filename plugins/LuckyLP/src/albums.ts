import { redux, TidalApi } from "@luna/lib";

/** Every album id in the user's TIDAL "My Collection", newest first. */
export async function collectionAlbumIds(): Promise<string[]> {
	const ids: string[] = [];
	let cursor: string | undefined;
	do {
		const { data, response } = await TidalApi.openApi.GET("/userCollectionAlbums/{id}/relationships/items", {
			params: { path: { id: "me" }, query: { "page[cursor]": cursor } as never },
		});
		if (!response.ok) throw new Error(`My Collection albums: ${response.status} ${response.statusText}`);
		for (const item of data?.data ?? []) ids.push(String(item.id));
		const next = data?.links?.next;
		cursor = next ? (new URL(next, "https://openapi.tidal.com").searchParams.get("page[cursor]") ?? undefined) : undefined;
	} while (cursor);
	return ids;
}

/** Opens the album page and starts playing it from the first track. */
export async function playAlbum(albumId: string) {
	const items = await TidalApi.albumItems(albumId);
	const mediaItemIds = (items ?? []).map((i) => i.item?.id).filter((id): id is number => id !== undefined);
	if (mediaItemIds.length === 0) throw new Error(`Album ${albumId} has no playable tracks`);
	redux.actions["router/PUSH"]({ pathname: `/album/${albumId}`, search: "", replace: false } as never);
	redux.actions["playQueue/ADD_NOW"]({
		context: { type: "album", id: albumId },
		mediaItemIds,
		fromIndex: 0,
		overwritePlayQueue: true,
	});
}

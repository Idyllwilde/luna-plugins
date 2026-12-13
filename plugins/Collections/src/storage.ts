import { ReactiveStore } from "@luna/core";

export const DEFAULT_GIST = "https://gist.github.com/Idyllwilde/7871123abb35690a9d34707b54721f84";

export const storage = await ReactiveStore.getPluginStorage("Collections", {
	gistUrl: DEFAULT_GIST,
	filename: "collections.json",
	/** spotify:album:… → TIDAL album id, "" when TIDAL has no match */
	matches: {} as Record<string, string>,
	/** spotify:album:… → ISO date of the last failed match, retried after a week */
	misses: {} as Record<string, string>,
	/** Last gist content, so the page opens instantly and works offline */
	cache: null as null | { collections: string; albums: string; fetchedAt: string },
});

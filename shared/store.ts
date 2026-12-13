import { ReactiveStore } from "@luna/core";

export const DEFAULT_GIST = "https://gist.github.com/Idyllwilde/7871123abb35690a9d34707b54721f84";

/** One store shared by the Collections and Lucky LP plugins. */
export const store = await ReactiveStore.getPluginStorage("IdyllwildeCollections", {
	gistUrl: DEFAULT_GIST,
	filename: "collections.json",
	/** GitHub token with the `gist` scope; needed only to edit collections */
	token: "",
	/** spotify:album:… → TIDAL album id ("" = not on TIDAL) */
	matches: {} as Record<string, string>,
	/** spotify:album:… → TIDAL cover id */
	covers: {} as Record<string, string>,
	/** spotify:album:… → ISO date of the last failed match, retried after a week */
	misses: {} as Record<string, string>,
	cache: null as null | { collections: string; albums: string; fetchedAt: string },
	/** Lucky LP: collection uris to pick from (empty = every collection) */
	luckySources: [] as string[],
	luckyRecent: [] as string[],
	luckyAvoidRecent: 25,
});

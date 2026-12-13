// Reads the same gist the Spicetify Collections app syncs to (read-only).
import { store as storage } from "./store";

export interface AlbumInfo {
	t: string; // title
	a: string; // artists
	i: string; // cover url
	d: string; // release date
}

export interface Collection {
	uri: string;
	name: string;
	parentUri: string;
	/** The collection's own albums, in its saved order */
	albumUris: string[];
	children: Collection[];
}

const gistId = (url: string) => url.trim().split(/[/#?]/).filter(Boolean).find((p) => /^[0-9a-f]{20,}$/i.test(p)) ?? url.trim();

const authHeaders = (): Record<string, string> => (storage.token ? { Authorization: `token ${storage.token}` } : {});

export async function fetchGist(): Promise<void> {
	const res = await fetch(`https://api.github.com/gists/${gistId(storage.gistUrl)}`, {
		headers: { Accept: "application/vnd.github+json", ...authHeaders() },
		cache: "no-store",
	});
	if (!res.ok) throw new Error(`Gist ${res.status} ${res.statusText}`);
	const gist = await res.json();
	const file = gist.files?.[storage.filename];
	if (!file) throw new Error(`"${storage.filename}" not found in the gist`);
	const read = async (f: { content?: string; truncated?: boolean; raw_url?: string } | undefined) =>
		!f ? "" : f.truncated && f.raw_url ? await (await fetch(f.raw_url)).text() : (f.content ?? "");
	storage.cache = {
		collections: await read(file),
		albums: await read(gist.files?.["albums.json"]),
		fetchedAt: new Date().toISOString(),
	};
}

/**
 * Rewrites one collection's album list in the gist, keeping every other field and collection exactly
 * as stored, so the Spicetify app's three-way merge sees a normal edit.
 */
export async function saveCollectionItems(uri: string, items: string[]): Promise<void> {
	if (!storage.token) throw new Error("Add a GitHub token (gist scope) in the Collections settings to edit.");
	await fetchGist(); // edit the latest version, not a stale one
	const list = JSON.parse(storage.cache?.collections || "[]");
	const target = (Array.isArray(list) ? list : []).find((c: { uri?: string; name?: string }) => String(c.uri ?? c.name) === uri);
	if (!target) throw new Error("Collection not found in the gist");
	const own = new Set(items);
	// Keep local files and anything this plugin doesn't show, in their place at the end
	const key = Array.isArray(target.items) ? "items" : Array.isArray(target.uris) ? "uris" : "items";
	const others = (target[key] ?? []).filter((u: unknown) => typeof u !== "string" || (!u.startsWith("spotify:album:") && !own.has(u)));
	target[key] = [...items, ...others];
	const content = JSON.stringify(list);
	const res = await fetch(`https://api.github.com/gists/${gistId(storage.gistUrl)}`, {
		method: "PATCH",
		headers: { Accept: "application/vnd.github+json", "Content-Type": "application/json", ...authHeaders() },
		body: JSON.stringify({ files: { [storage.filename]: { content } } }),
	});
	if (!res.ok) throw new Error(`Saving failed: ${res.status} ${res.statusText}`);
	if (storage.cache) storage.cache = { ...storage.cache, collections: content };
}

const isAlbum = (v: unknown): v is string => typeof v === "string" && v.startsWith("spotify:album:");

function albumUrisDeep(value: unknown, out: Set<string>) {
	if (isAlbum(value)) out.add(value);
	else if (Array.isArray(value)) value.forEach((v) => albumUrisDeep(v, out));
	else if (value && typeof value === "object") {
		for (const [k, v] of Object.entries(value)) if (k !== "parentCollection" && k !== "uri") albumUrisDeep(v, out);
	}
}

/** Same reading rules as the Spicetify app: collections may nest through `parentCollection`. */
export function parseCollections(raw: string): Collection[] {
	let json: unknown;
	try { json = JSON.parse(raw || "[]"); } catch { return []; }
	const found: Record<string, unknown>[] = [];
	const visit = (v: unknown) => {
		if (Array.isArray(v)) v.forEach(visit);
		else if (v && typeof v === "object") {
			if (String((v as { type?: unknown }).type).toLowerCase() === "collection") found.push(v as Record<string, unknown>);
			Object.values(v).forEach(visit);
		}
	};
	visit(json);
	if (!found.length && Array.isArray(json)) found.push(...(json as Record<string, unknown>[]));

	const cols: Collection[] = found.map((c, i) => {
		const set = new Set<string>();
		albumUrisDeep(c, set);
		const name = String(c.name ?? c.title ?? c.label ?? `Collection ${i + 1}`);
		return {
			uri: String(c.uri ?? name),
			name,
			parentUri: typeof c.parentCollection === "string" ? c.parentCollection : "",
			albumUris: [...set],
			children: [],
		};
	});
	const byUri = new Map(cols.map((c) => [c.uri, c]));
	const roots: Collection[] = [];
	for (const c of cols) {
		const parent = c.parentUri && c.parentUri !== c.uri ? byUri.get(c.parentUri) : undefined;
		if (parent && !isAncestor(c, parent, byUri)) parent.children.push(c);
		else roots.push(c);
	}
	const sort = (list: Collection[]) => {
		list.sort((a, b) => a.name.localeCompare(b.name));
		list.forEach((c) => sort(c.children));
	};
	sort(roots);
	return roots;
}

function isAncestor(c: Collection, of: Collection, byUri: Map<string, Collection>) {
	const seen = new Set<string>();
	for (let p: Collection | undefined = of; p && !seen.has(p.uri); p = byUri.get(p.parentUri)) {
		if (p === c) return true;
		seen.add(p.uri);
	}
	return false;
}

export function parseAlbumIndex(raw: string): Record<string, AlbumInfo> {
	try { return JSON.parse(raw || "{}")?.albums ?? {}; } catch { return {}; }
}

/** A collection's own albums followed by those of its sub-collections, without repeats. */
export function deepAlbums(c: Collection, out: string[] = [], seen = new Set<string>()): string[] {
	for (const u of c.albumUris) if (!seen.has(u)) { seen.add(u); out.push(u); }
	c.children.forEach((k) => deepAlbums(k, out, seen));
	return out;
}

export const flattenCollections = (cols: Collection[]): Collection[] => cols.flatMap((c) => [c, ...flattenCollections(c.children)]);

import React from "react";

import { type AlbumInfo, type Collection, deepAlbums, fetchGist, parseAlbumIndex, parseCollections, saveCollectionItems } from "../../../shared/gist";
import { luckyLP } from "../../../shared/lucky";
import { store } from "../../../shared/store";
import { coverUrl, matchAlbum, openAlbum, playAlbum, searchOnTidal } from "../../../shared/tidal";
import { trace } from "./trace";

type Sort = "custom" | "date-desc" | "date-asc" | "artist" | "title";

function Tree(props: { cols: Collection[]; selected?: string; open: Set<string>; onToggle: (uri: string) => void; onSelect: (c: Collection) => void; depth?: number }) {
	const { cols, selected, open, onToggle, onSelect, depth = 0 } = props;
	return (
		<>
			{cols.map((c) => (
				<React.Fragment key={c.uri}>
					<div className={`idc-node${selected === c.uri ? " idc-active" : ""}`} style={{ paddingLeft: 10 + depth * 14 }} onClick={() => onSelect(c)} title={c.name}>
						<span
							className="idc-caret"
							onClick={(e) => {
								e.stopPropagation();
								if (c.children.length) onToggle(c.uri);
							}}
						>
							{c.children.length ? (open.has(c.uri) ? "▾" : "▸") : ""}
						</span>
						<span className="idc-name">{c.name}</span>
						<span className="idc-count">{deepAlbums(c).length}</span>
					</div>
					{c.children.length > 0 && open.has(c.uri) && <Tree {...props} cols={c.children} depth={depth + 1} />}
				</React.Fragment>
			))}
		</>
	);
}

function Card(props: {
	uri: string;
	info?: AlbumInfo;
	tidalId?: string;
	editable: boolean;
	onRemove: () => void;
	dragProps: React.HTMLAttributes<HTMLDivElement>;
}) {
	const { uri, info, tidalId, editable, onRemove, dragProps } = props;
	const missing = tidalId === "";
	const img = coverUrl(store.covers[uri]) ?? info?.i;
	const open = () => (tidalId ? openAlbum(tidalId) : searchOnTidal(info));
	const play = (e: React.MouseEvent) => {
		e.stopPropagation();
		if (tidalId) playAlbum(tidalId).catch(trace.msg.err.withContext("play"));
	};
	return (
		<div className={`idc-card${missing ? " idc-missing" : ""}`} onClick={open} title={missing ? "Not found on TIDAL: click to search" : info?.t} {...dragProps}>
			<div className="idc-cover">
				{img ? <img src={img} loading="lazy" draggable={false} /> : <div className="idc-noimg" />}
				{tidalId && (
					<button className="idc-play" onClick={play} aria-label="Play">
						▶
					</button>
				)}
				{editable && (
					<button
						className="idc-remove"
						title="Remove from this collection"
						onClick={(e) => {
							e.stopPropagation();
							onRemove();
						}}
					>
						✕
					</button>
				)}
			</div>
			<div className="idc-title">{info?.t ?? uri}</div>
			<div className="idc-sub">
				{info?.a}
				{info?.d ? ` · ${info.d.slice(0, 4)}` : ""}
				{missing ? " · not on TIDAL" : tidalId === undefined ? " · matching…" : ""}
			</div>
		</div>
	);
}

export function CollectionsPage() {
	const [raw, setRaw] = React.useState(store.cache);
	const [error, setError] = React.useState<string>();
	const [selectedUri, setSelectedUri] = React.useState<string>();
	const [open, setOpen] = React.useState<Set<string>>(new Set());
	const [sort, setSort] = React.useState<Sort>("custom");
	const [status, setStatus] = React.useState<Record<string, string | undefined>>(() => ({ ...store.matches }));
	const [order, setOrder] = React.useState<string[] | null>(null); // optimistic order while saving
	const [saving, setSaving] = React.useState(false);
	const dragFrom = React.useRef<number | null>(null);

	const refresh = React.useCallback(() => {
		setError(undefined);
		fetchGist()
			.then(() => setRaw(store.cache))
			.catch((e) => setError(String(e?.message ?? e)));
	}, []);
	React.useEffect(refresh, [refresh]);

	const roots = React.useMemo(() => parseCollections(raw?.collections ?? ""), [raw]);
	const index = React.useMemo(() => parseAlbumIndex(raw?.albums ?? ""), [raw]);
	const byUri = React.useMemo(() => {
		const m = new Map<string, Collection>();
		const walk = (cs: Collection[]) => cs.forEach((c) => (m.set(c.uri, c), walk(c.children)));
		walk(roots);
		return m;
	}, [roots]);
	const current = (selectedUri && byUri.get(selectedUri)) || roots[0];
	const ownOnly = (current?.albumUris.length ?? 0) > 0;
	const base = React.useMemo(() => (!current ? [] : ownOnly ? current.albumUris : deepAlbums(current)), [current, ownOnly]);
	const items = order ?? base;
	const editable = Boolean(store.token) && ownOnly && sort === "custom" && !saving;

	const shown = React.useMemo(() => {
		if (sort === "custom") return items;
		const k = (u: string) => index[u];
		const cmp: Record<Exclude<Sort, "custom">, (a: string, b: string) => number> = {
			"date-desc": (a, b) => (k(b)?.d ?? "").localeCompare(k(a)?.d ?? ""),
			"date-asc": (a, b) => (k(a)?.d ?? "").localeCompare(k(b)?.d ?? ""),
			artist: (a, b) => (k(a)?.a ?? "").localeCompare(k(b)?.a ?? ""),
			title: (a, b) => (k(a)?.t ?? "").localeCompare(k(b)?.t ?? ""),
		};
		return [...items].sort(cmp[sort]);
	}, [items, sort, index]);

	// Match albums to TIDAL two at a time; results are cached across sessions.
	React.useEffect(() => {
		let cancelled = false;
		const todo = base.filter((u) => store.matches[u] === undefined || store.matches[u] === "");
		const worker = async () => {
			while (!cancelled && todo.length) {
				const uri = todo.shift()!;
				try {
					const id = await matchAlbum(uri, index[uri]);
					if (!cancelled) setStatus((s) => ({ ...s, [uri]: id }));
				} catch (e) {
					trace.warn.withContext("match")(e);
				}
			}
		};
		worker();
		worker();
		return () => {
			cancelled = true;
		};
	}, [base, index]);

	const save = async (next: string[]) => {
		if (!current) return;
		setOrder(next);
		setSaving(true);
		try {
			await saveCollectionItems(current.uri, next);
			setRaw(store.cache);
		} catch (e) {
			trace.msg.err.withContext("save")(e);
		} finally {
			setOrder(null);
			setSaving(false);
		}
	};

	const dragProps = (i: number): React.HTMLAttributes<HTMLDivElement> =>
		editable
			? {
					draggable: true,
					onDragStart: () => (dragFrom.current = i),
					onDragOver: (e) => e.preventDefault(),
					onDrop: (e) => {
						e.preventDefault();
						const from = dragFrom.current;
						dragFrom.current = null;
						if (from === null || from === i) return;
						const next = [...items];
						const [moved] = next.splice(from, 1);
						next.splice(i, 0, moved);
						save(next);
					},
				}
			: {};

	const found = base.filter((u) => status[u]).length;

	return (
		<div className="idc-page">
			<aside className="idc-side">
				<div className="idc-head">
					Collections
					<button className="idc-icon-btn" onClick={refresh} title="Reload from the gist">
						⟳
					</button>
				</div>
				{error && <div className="idc-error">{error}</div>}
				<Tree
					cols={roots}
					selected={current?.uri}
					open={open}
					onToggle={(uri) => setOpen((o) => new Set(o.has(uri) ? [...o].filter((x) => x !== uri) : [...o, uri]))}
					onSelect={(c) => {
						setSelectedUri(c.uri);
						setOrder(null);
						if (c.children.length) setOpen((o) => new Set([...o, c.uri]));
					}}
				/>
			</aside>
			<main className="idc-main">
				{current ? (
					<>
						<div className="idc-toolbar">
							<div>
								<h1 className="idc-h1">{current.name}</h1>
								<div className="idc-meta">
									{base.length} albums · {found} on TIDAL
									{!ownOnly && current.children.length ? " · from its sub-collections" : ""}
									{saving ? " · saving…" : ""}
								</div>
							</div>
							<div className="idc-actions">
								<button
									className="idc-btn idc-primary"
									onClick={() => luckyLP(current.uri).catch(trace.msg.err.withContext("Lucky LP"))}
									title="Play a random album from this collection"
								>
									🎲 Lucky LP
								</button>
								<select className="idc-select" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
									<option value="custom">Custom order</option>
									<option value="date-desc">Newest first</option>
									<option value="date-asc">Oldest first</option>
									<option value="artist">Artist A–Z</option>
									<option value="title">Title A–Z</option>
								</select>
							</div>
						</div>
						{current.children.length > 0 && (
							<div className="idc-folders">
								{current.children.map((c) => (
									<div key={c.uri} className="idc-folder" onClick={() => setSelectedUri(c.uri)}>
										📁 {c.name} <span className="idc-count">{deepAlbums(c).length}</span>
									</div>
								))}
							</div>
						)}
						{!store.token && ownOnly && (
							<div className="idc-hint">Add a GitHub token in the Collections settings to reorder (drag) and remove albums.</div>
						)}
						<div className="idc-grid">
							{shown.map((u, i) => (
								<Card
									key={u}
									uri={u}
									info={index[u]}
									tidalId={status[u]}
									editable={editable}
									onRemove={() => save(items.filter((x) => x !== u))}
									dragProps={dragProps(i)}
								/>
							))}
						</div>
					</>
				) : (
					<div className="idc-meta">{raw ? "No collections in the gist." : "Loading your collections…"}</div>
				)}
			</main>
		</div>
	);
}

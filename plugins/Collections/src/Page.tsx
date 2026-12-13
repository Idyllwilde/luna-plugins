import { redux } from "@luna/lib";
import React from "react";

import { type AlbumInfo, type Collection, deepAlbums, fetchGist, parseAlbumIndex, parseCollections } from "./gist";
import { matchAlbum } from "./match";
import { playAlbum } from "./play";
import { storage } from "./storage";
import { trace } from "./trace";

type Status = Record<string, string | undefined>; // spotify uri → TIDAL id / "" (not on TIDAL)

const openAlbum = (id: string) => redux.actions["router/PUSH"]({ pathname: `/album/${id}`, search: "", replace: false } as never);

function Tree({ cols, selected, onSelect, depth = 0 }: { cols: Collection[]; selected?: string; onSelect: (c: Collection) => void; depth?: number }) {
	return (
		<>
			{cols.map((c) => (
				<React.Fragment key={c.uri}>
					<div
						className={`idc-node${selected === c.uri ? " idc-active" : ""}`}
						style={{ paddingLeft: 12 + depth * 14 }}
						onClick={() => onSelect(c)}
						title={c.name}
					>
						{c.children.length ? "▸ " : ""}
						{c.name}
						<span className="idc-count">{deepAlbums(c).length}</span>
					</div>
					{c.children.length > 0 && <Tree cols={c.children} selected={selected} onSelect={onSelect} depth={depth + 1} />}
				</React.Fragment>
			))}
		</>
	);
}

function Card({ uri, info, tidalId }: { uri: string; info?: AlbumInfo; tidalId?: string }) {
	const missing = tidalId === "";
	const play = (e: React.MouseEvent) => {
		e.stopPropagation();
		if (tidalId) playAlbum(tidalId).catch(trace.msg.err.withContext("play"));
	};
	return (
		<div className={`idc-card${missing ? " idc-missing" : ""}`} onClick={() => tidalId && openAlbum(tidalId)} title={missing ? "Not found on TIDAL" : info?.t}>
			<div className="idc-cover">
				{info?.i ? <img src={info.i} loading="lazy" /> : <div className="idc-noimg" />}
				{tidalId && (
					<button className="idc-play" onClick={play} aria-label="Play">
						▶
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
	const [raw, setRaw] = React.useState(storage.cache);
	const [error, setError] = React.useState<string>();
	const [selected, setSelected] = React.useState<Collection>();
	const [status, setStatus] = React.useState<Status>(() => ({ ...storage.matches }));

	const refresh = React.useCallback(() => {
		setError(undefined);
		fetchGist()
			.then(() => setRaw(storage.cache))
			.catch((e) => setError(String(e?.message ?? e)));
	}, []);
	React.useEffect(refresh, [refresh]);

	const roots = React.useMemo(() => parseCollections(raw?.collections ?? ""), [raw]);
	const index = React.useMemo(() => parseAlbumIndex(raw?.albums ?? ""), [raw]);
	const current = selected ?? roots[0];
	const albums = React.useMemo(() => (current ? deepAlbums(current) : []), [current]);

	// Match the visible albums one by one; results are cached across sessions.
	React.useEffect(() => {
		let cancelled = false;
		(async () => {
			for (const uri of albums) {
				if (cancelled) return;
				if (storage.matches[uri]) continue;
				try {
					const id = await matchAlbum(uri, index[uri]);
					if (!cancelled) setStatus((s) => ({ ...s, [uri]: id }));
				} catch (e) {
					trace.warn.withContext("match")(e);
				}
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [albums, index]);

	const found = albums.filter((u) => status[u]).length;

	return (
		<div className="idc-page">
			<aside className="idc-side">
				<div className="idc-head">
					Collections
					<button className="idc-refresh" onClick={refresh} title="Reload from the gist">
						⟳
					</button>
				</div>
				{error && <div className="idc-error">{error}</div>}
				<Tree cols={roots} selected={current?.uri} onSelect={setSelected} />
			</aside>
			<main className="idc-main">
				{current ? (
					<>
						<h1 className="idc-h1">{current.name}</h1>
						<div className="idc-meta">
							{albums.length} albums · {found} on TIDAL
							{current.children.length ? ` · includes ${current.children.length} sub-collection(s)` : ""}
						</div>
						<div className="idc-grid">
							{albums.map((u) => (
								<Card key={u} uri={u} info={index[u]} tidalId={status[u]} />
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

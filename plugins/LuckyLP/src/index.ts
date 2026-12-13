import { type LunaUnload, Tracer } from "@luna/core";
import { ContextMenu, Shortcut } from "@luna/lib";

import { collectionAlbumIds, playAlbum } from "./albums";
import { storage } from "./Settings";
export { Settings } from "./Settings";

export const { trace, errSignal } = Tracer("[LuckyLP]");
export const unloads = new Set<LunaUnload>();

async function luckyLP() {
	try {
		const all = await collectionAlbumIds();
		if (all.length === 0) return trace.msg.warn("Your TIDAL collection has no albums yet.");
		const recent = new Set(storage.recent);
		const pool = all.filter((id) => !recent.has(id));
		const choices = pool.length > 0 ? pool : all;
		const pick = choices[Math.floor(Math.random() * choices.length)];
		storage.recent = [pick, ...storage.recent].slice(0, storage.avoidRecent);
		await playAlbum(pick);
	} catch (err) {
		trace.msg.err.withContext("luckyLP")(err);
	}
}

const button = ContextMenu.addButton(unloads);
button.text = "Lucky LP";
button.onClick(luckyLP);
ContextMenu.onOpen(unloads, async ({ event, contextMenu }) => {
	if (event.type === "USER_PROFILE") await button.show(contextMenu);
});

Shortcut.register(unloads, { id: "LuckyLP.play", keys: "Ctrl+Shift+L", label: "Lucky LP: play a random album", action: luckyLP });

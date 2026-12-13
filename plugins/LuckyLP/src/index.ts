import { type LunaUnload, Tracer } from "@luna/core";
import { ContextMenu, Shortcut } from "@luna/lib";

import { DICE_ICON, luckyLP } from "../../../shared/lucky";
import { addSidebarEntry } from "../../../shared/sidebar";
export { Settings } from "./Settings";

export const { trace, errSignal } = Tracer("[LuckyLP]");
export const unloads = new Set<LunaUnload>();

const play = () =>
	luckyLP()
		.then((title) => trace.msg.log(`Lucky LP: ${title}`))
		.catch(trace.msg.err.withContext("Lucky LP"));

addSidebarEntry(unloads, { id: "lucky-lp", label: "Lucky LP", icon: DICE_ICON, onClick: play });

const button = ContextMenu.addButton(unloads);
button.text = "Lucky LP";
button.onClick(play);
ContextMenu.onOpen(unloads, async ({ event, contextMenu }) => {
	if (event.type === "USER_PROFILE") await button.show(contextMenu);
});

Shortcut.register(unloads, { id: "LuckyLP.play", keys: "Ctrl+Shift+L", label: "Lucky LP: play a random album from your collections", action: play });

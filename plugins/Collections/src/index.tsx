import type { LunaUnload } from "@luna/core";
import { ContextMenu, Shortcut, StyleTag } from "@luna/lib";
import { Page } from "@luna/ui";
import React from "react";

import { COLLECTIONS_ICON } from "../../../shared/lucky";
import { addSidebarEntry } from "../../../shared/sidebar";
import { CollectionsPage } from "./Page";
import css from "file://styles.css?minify";
export { Settings } from "./Settings";
export { errSignal } from "./trace";

export const unloads = new Set<LunaUnload>();

new StyleTag("idyllwilde-collections", unloads, css);

const page = Page.register("Collections", unloads, <CollectionsPage />);

addSidebarEntry(unloads, { id: "collections", label: "Collections", icon: COLLECTIONS_ICON, onClick: () => page.open() });

const button = ContextMenu.addButton(unloads);
button.text = "Collections";
button.onClick(() => page.open());
ContextMenu.onOpen(unloads, async ({ event, contextMenu }) => {
	if (event.type === "USER_PROFILE") await button.show(contextMenu);
});

Shortcut.register(unloads, { id: "Collections.open", keys: "Ctrl+Shift+O", label: "Open Collections", action: () => page.open() });

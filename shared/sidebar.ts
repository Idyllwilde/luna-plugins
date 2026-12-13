// Adds entries to TIDAL's left sidebar, next to Home / Feed / Explore.
import type { LunaUnloads } from "@luna/core";
import { observe } from "@luna/lib";

export interface SidebarEntry {
	id: string;
	label: string;
	/** Inner SVG markup for a 24×24 viewBox */
	icon: string;
	onClick: () => void;
	/** Shown as selected while this returns true */
	isActive?: () => boolean;
}

export function addSidebarEntry(unloads: LunaUnloads, entry: SidebarEntry) {
	const attr = `luna-${entry.id}`;
	const inject = (nav: Element) => {
		if (nav.querySelector(`[data-test="${attr}"]`)) return;
		const template = nav.querySelector<HTMLAnchorElement>('a[data-test^="sidebar-"]');
		if (!template) return;
		const item = document.createElement("a");
		item.className = template.className.split(" ").filter((c) => !c.startsWith("_selected")).join(" ");
		item.dataset.test = attr;
		item.href = "#";
		const iconClass = template.querySelector("svg")?.getAttribute("class") ?? "";
		const titleClass = template.querySelector("span")?.getAttribute("class") ?? "";
		item.innerHTML = `<svg class="${iconClass}" viewBox="0 0 24 24" fill="currentColor">${entry.icon}</svg><span class="${titleClass}"></span>`;
		item.querySelector("span")!.textContent = entry.label;
		item.addEventListener("click", (e) => {
			e.preventDefault();
			entry.onClick();
		});
		nav.appendChild(item);
		unloads.add(() => item.remove());
	};
	observe(unloads, 'div[class^="_fixedNavigation"]', inject);
}

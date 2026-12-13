import { LunaNumberSetting, LunaSettings, LunaSwitchSetting } from "@luna/ui";
import React from "react";

import { flattenCollections, parseCollections } from "../../../shared/gist";
import { store } from "../../../shared/store";

export const Settings = () => {
	const [avoid, setAvoid] = React.useState(store.luckyAvoidRecent);
	const [sources, setSources] = React.useState(store.luckySources);
	const cols = flattenCollections(parseCollections(store.cache?.collections ?? ""));
	const toggle = (uri: string, on: boolean) =>
		setSources((store.luckySources = on ? [...store.luckySources, uri] : store.luckySources.filter((u) => u !== uri)));
	return (
		<LunaSettings>
			<LunaNumberSetting
				title="Avoid recent picks"
				desc="Don't pick any of the last N albums again"
				value={avoid}
				min={0}
				max={500}
				onNumber={(n: number) => setAvoid((store.luckyAvoidRecent = n))}
			/>
			{cols.length === 0 && <div>Open Collections once to load your collections.</div>}
			{cols.map((c) => (
				<LunaSwitchSetting
					key={c.uri}
					title={c.name}
					desc={sources.length === 0 ? "All collections are used while none is switched on" : "Pick from this collection"}
					checked={sources.includes(c.uri)}
					onChange={(_: unknown, on: boolean) => toggle(c.uri, on)}
				/>
			))}
		</LunaSettings>
	);
};

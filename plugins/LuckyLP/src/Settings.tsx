import { ReactiveStore } from "@luna/core";
import { LunaNumberSetting, LunaSettings } from "@luna/ui";
import React from "react";

export const storage = await ReactiveStore.getPluginStorage("LuckyLP", {
	/** Don't pick any of the last N albums again */
	avoidRecent: 25,
	recent: [] as string[],
});

export const Settings = () => {
	const [avoidRecent, setAvoidRecent] = React.useState(storage.avoidRecent);
	return (
		<LunaSettings>
			<LunaNumberSetting
				title="Avoid recent picks"
				desc="Don't pick any of the last N albums again (default: 25)"
				value={avoidRecent}
				min={0}
				max={500}
				onNumber={(num: number) => setAvoidRecent((storage.avoidRecent = num))}
			/>
		</LunaSettings>
	);
};

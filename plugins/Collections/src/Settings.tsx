import { LunaButtonSetting, LunaSecureTextSetting, LunaSettings, LunaTextSetting } from "@luna/ui";
import React from "react";

import { store } from "../../../shared/store";

export const Settings = () => {
	const [gistUrl, setGistUrl] = React.useState(store.gistUrl);
	const [token, setToken] = React.useState(store.token);
	return (
		<LunaSettings>
			<LunaTextSetting
				title="Gist"
				desc="The gist your Spicetify Collections app syncs to"
				value={gistUrl}
				onChange={(e: React.ChangeEvent<HTMLInputElement>) => setGistUrl((store.gistUrl = e.target.value))}
			/>
			<LunaSecureTextSetting
				title="GitHub token"
				desc="Classic token with only the 'gist' scope. Needed to reorder and remove albums; browsing works without it."
				value={token}
				onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setToken((store.token = e.target.value.trim()))}
			/>
			<LunaButtonSetting
				title="Match albums again"
				desc="Forget all TIDAL matches and look every album up again"
				onClick={() => {
					store.matches = {};
					store.covers = {};
					store.misses = {};
				}}
				children="Reset matches"
			/>
		</LunaSettings>
	);
};

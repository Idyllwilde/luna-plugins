import { LunaButtonSetting, LunaSettings, LunaTextSetting } from "@luna/ui";
import React from "react";

import { storage } from "./storage";

export const Settings = () => {
	const [gistUrl, setGistUrl] = React.useState(storage.gistUrl);
	const [filename, setFilename] = React.useState(storage.filename);
	return (
		<LunaSettings>
			<LunaTextSetting
				title="Gist"
				desc="The gist your Spicetify Collections app syncs to"
				value={gistUrl}
				onChange={(e: React.ChangeEvent<HTMLInputElement>) => setGistUrl((storage.gistUrl = e.target.value))}
			/>
			<LunaTextSetting
				title="File name"
				desc="Collections file inside the gist (default: collections.json)"
				value={filename}
				onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFilename((storage.filename = e.target.value))}
			/>
			<LunaButtonSetting
				title="Forget TIDAL matches"
				desc="Match every album again on the next visit"
				onClick={() => {
					storage.matches = {};
					storage.misses = {};
				}}
				children="Reset"
			/>
		</LunaSettings>
	);
};

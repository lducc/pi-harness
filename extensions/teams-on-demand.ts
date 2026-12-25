// Loads pi-teams with its 40 tools switched off until a message mentions Teams.
// tool_search cannot do this: tools it finds are not callable in the same turn through claude-bridge.
import teams from "../npm/node_modules/@patimweb/pi-teams/index.ts";

export default function (pi: any) {
	const names: string[] = [];
	pi.on("input", (event: any) => {
		if (/\bteams\b/i.test(event.text)) pi.setActiveTools([...new Set([...pi.getActiveTools(), ...names])]);
	});
	const registerTool = (tool: any) => {
		names.push(tool.name);
		pi.registerTool({ ...tool, defaultActive: false });
	};
	return teams(new Proxy(pi, { get: (target, key) => (key === "registerTool" ? registerTool : target[key]) }));
}

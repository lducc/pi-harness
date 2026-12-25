// Stops new subagents when memory is short, before Linux starts closing other programs.
import { readFileSync } from "node:fs";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const NEED_MB = 2500; // a subagent takes about 350, or 950 with its own browser, the rest is room for other programs

export default function (pi: ExtensionAPI) {
	pi.on("tool_call", (event) => {
		if (event.toolName !== "subagent") return;
		const free = Math.round(Number(readFileSync("/proc/meminfo", "utf8").match(/MemAvailable:\s+(\d+)/)![1]) / 1024);
		if (free >= NEED_MB) return;
		return {
			block: true,
			reason: `Only ${free} MB of memory is free and a new subagent needs ${NEED_MB}. Wait for a running subagent to finish, or do this step yourself.`,
		};
	});
}

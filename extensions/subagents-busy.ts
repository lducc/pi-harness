// Tells pi-goal-x how many subagents are running, so a goal waits for them instead of pausing.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const RUNNING = Symbol.for("pi-subagents/running-children-count");

export default function (pi: ExtensionAPI) {
	let poll: NodeJS.Timeout;

	function report() {
		const count = (globalThis as any)[RUNNING]?.() ?? 0;
		pi.events.emit("pi-goal:busy", { source: "subagents", count });
	}

	pi.on("session_start", () => {
		poll = setInterval(report, 5000);
	});
	pi.on("turn_end", report);
	pi.on("session_shutdown", () => clearInterval(poll));
}

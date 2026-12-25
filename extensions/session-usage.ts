// Shows how much of the Claude plan is used in the status bar, and offers a /handoff when a chat gets long.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const HEADER = "anthropic-ratelimit-unified-";
const LONG = [150_000, 300_000, 500_000]; // tokens, one offer at each

const percent = (used: string) => `${Math.round(Number(used) * 100)}%`;
const clock = (seconds: string) => new Date(Number(seconds) * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export default function (pi: ExtensionAPI) {
	let offers = 0;

	pi.on("after_provider_response", (event, ctx) => {
		const get = (name: string) => event.headers[HEADER + name];
		const hours = get("5h-utilization");
		const days = get("7d-utilization");
		const reset = get("5h-reset");
		if (!hours && !days) return;

		const parts: string[] = [];
		if (hours) parts.push(`5h ${percent(hours)}${reset ? ` (resets ${clock(reset)})` : ""}`);
		if (days) parts.push(`7d ${percent(days)}`);
		if (get("status") === "rejected") parts.push("LIMITED");
		ctx.ui.setStatus("claude", `claude ${parts.join(" · ")}`);
	});

	pi.on("agent_end", (_event, ctx) => {
		const tokens = ctx.getContextUsage()?.tokens ?? 0;
		const passed = LONG.filter((limit) => tokens >= limit).length;
		if (passed <= offers) return;
		offers = passed;
		ctx.ui.notify(`This chat holds ${Math.round(tokens / 1000)}k tokens. Type the next task after /handoff, or clear the line to continue.`, "warning");
		if (!ctx.ui.getEditorText()) ctx.ui.setEditorText("/handoff ");
	});
}

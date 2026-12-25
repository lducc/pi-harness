// Puts the user's notes into the chat: the profile at the start, the note for a kind of work when that work begins.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { written } from "./checks.ts";

const AGENT = join(homedir(), ".pi", "agent");
const MEMORY = join(AGENT, "memory");
const HELPER = process.env.PI_SUBAGENT_ID !== undefined;
const SCREENS = "taste/ui.md";

// A note joins once per chat, when a message matches `asked` or a tool call matches `touched`.
const GUIDES = [
	{
		note: "taste/code.md",
		asked: /\b(code|script|function|refactor|implement|debug|bug|tests?|commit|cli|endpoint|\w+\.(py|ts|js|sh|sql))\b/i,
		touched: /\.(py|ts|tsx|js|jsx|sh|go|rs|sql|java|c|cpp|ipynb)$/m,
	},
	{
		note: SCREENS,
		asked: /\b(website|web ?page|home ?page|landing|index\.html|dashboard|slides?|poster|ui|ux|redesign|look for the|screens?)\b/i,
		touched: /\.(html|css|scss|tsx|jsx|vue|svelte|astro|pptx)$|skills\/(impeccable|frontend-design|design-taste-frontend)\//m,
	},
	{
		note: "taste/papers.md",
		asked: /\b(latex|camera.ready|resume)\b/i,
		touched: /\.(tex|bib)$/m,
	},
	{
		note: "taste/research.md",
		mainOnly: true,
		asked: /\b(literature|novelty|research (question|idea)s?|paper ideas?)\b/i,
		touched: /ketch search|search-papers/,
	},
	{
		note: "taste/build.md",
		mainOnly: true,
		asked: /\b(plan|approach|method(ology)?|architecture|pipeline|baseline|build|make (me|us)|from scratch|improve|(first|1st) principles?|(what|how) (do|should|can|would) (we|i))\b/i,
	},
	{
		note: "taste/explain.md",
		mainOnly: true,
		asked: /\b(explain|teach me|confused|(don'?t|cant|can'?t) (really |even )?(understand|get (it|why|how|what|this|that))|understand (why|how|it|this)|how (does|do|is|are) .{2,60} work)\b/i,
	},
].filter((guide) => !(HELPER && guide.mainOnly));

const ASKS_NEW =
	/\bideas?\b|\bbrainstorm|\binspiration|\bnovel\b|\bcreative\b|\bunique\b|\bnames? for\b|\bpick a (look|name|theme|style)|\bnew (look|design|theme|style|directions?|topics?|angles?)\b|\b(research|paper) (directions?|topics?|questions?)\b/i;

function body(file: string): string {
	return readFileSync(join(MEMORY, file), "utf8").replace(/^---\n[\s\S]*?\n---\n/, "").trim();
}

function description(file: string): string {
	return readFileSync(join(MEMORY, file), "utf8").match(/^description:\s*(.+)$/m)?.[1] ?? "";
}

function profile(): string {
	const notes = readdirSync(MEMORY, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".md") && file !== "me.md");
	const index = notes.sort().map((file) => `- memory/${file}: ${description(file)}`);
	return `The user's memory lives in ~/.pi/agent/memory. Their profile is below. Open a note from the list when the task needs it.\n\n${body("me.md")}\n\nNotes:\n${index.join("\n")}`;
}

// Six random words, so ideas and looks do not start from the same place every time.
function sparks(): string {
	const words = readFileSync(join(AGENT, "extensions", "sparks.txt"), "utf8").trim().split("\n");
	const pick = () => words.splice(Math.floor(Math.random() * words.length), 1)[0];
	return `Sparks, picked at random: ${Array.from({ length: 6 }, pick).join(", ")}`;
}

export default function (pi: ExtensionAPI) {
	let on = true;
	const attached = new Set<string>();

	function attach(begins: (guide: (typeof GUIDES)[number]) => boolean | undefined): string[] {
		const fresh = GUIDES.filter((guide) => !attached.has(guide.note) && existsSync(join(MEMORY, guide.note)) && begins(guide));
		return fresh.map(({ note }) => {
			attached.add(note);
			return `[The user's standing notes for this kind of work, memory/${note}]\n${body(note)}`;
		});
	}

	pi.on("session_start", () => attached.clear());
	pi.on("session_compact", () => attached.clear());

	pi.on("before_agent_start", (event) => {
		const { sections } = event.systemPromptOptions;
		if (on && !HELPER && existsSync(join(MEMORY, "me.md"))) sections.user_memory = profile();
		else delete sections.user_memory;
		if (!on || event.messageType !== "user") return;

		const hadScreens = attached.has(SCREENS);
		const extra = attach((guide) => guide.asked.test(event.prompt));
		const startsScreen = !hadScreens && attached.has(SCREENS);
		if (startsScreen || (!HELPER && ASKS_NEW.test(event.prompt))) extra.push(sparks());
		if (extra.length) return { message: { customType: "notes", display: false, content: extra.join("\n\n") } };
	});

	pi.on("tool_result", (event) => {
		if (!on || event.isError) return;
		const input = event.input as any;
		const seen = written(event.toolName, input);
		if (event.toolName === "bash") seen.push(input.command);
		if (event.toolName === "read") seen.push(input.path);
		const extra = attach((guide) => guide.touched?.test(seen.join("\n")));
		if (extra.length) return { content: [...event.content, { type: "text", text: extra.join("\n\n") }] };
	});

	pi.registerCommand("memory", {
		description: "Turn the memory on or off for this session: /memory on|off",
		handler: async (args, ctx) => {
			on = args.trim() !== "off";
			ctx.ui.setStatus("memory", on ? undefined : ctx.ui.theme.fg("warning", "memory off"));
			ctx.ui.notify(on ? "Memory on" : "Memory off for this session", "info");
		},
	});
}

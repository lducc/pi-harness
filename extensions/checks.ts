// Checks that need no model, in the main chat and in helpers: a linter for new files, and a look at every changed screen.
import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const SKILLS = join(homedir(), ".pi", "agent", "skills");
const CODE_LINT = ["ruff", "check", "-q", "--no-cache", "--output-format=concise", "--config", join(SKILLS, "simple-code/ruff.toml")];
const TEXT_LINT = ["python3", join(SKILLS, "writing-whip/scripts/lint.py")];
const OWN_NOTES = /(NOTES|LOG|AGENTS|CLAUDE|SKILL|HANDOFF)\.md$|\/memory\/|^\/tmp\//;
const SCREEN = /[^\s;|&<>'"()]+\.(html|css|scss|tsx|jsx|vue|svelte|astro)\b/g;
const WRITES = /\b(sed|perl) -\w*i|\.write\(|write_text\(|\b(cp|mv) /;

// Files a tool call wrote.
export function written(tool: string, input: any): string[] {
	if (tool === "write" || tool === "edit") return [input.path];
	if (tool === "bash") return [...input.command.matchAll(/(?:>|tee)\s*([^\s;|&<>'"]+\.\w+)/g)].map((match) => match[1]);
	return [];
}

// Most screen changes go through sed or a few lines of Python, so a command that names a screen and writes something counts.
function screens(tool: string, input: any): string[] {
	const names = tool === "bash" && WRITES.test(input.command) ? input.command : written(tool, input).join(" ");
	return names.match(SCREEN) ?? [];
}

// Both linters exit with an error when they find something.
function lint(file: string, cwd: string): Promise<string> {
	const [command, ...args] = file.endsWith(".py") ? CODE_LINT : TEXT_LINT;
	return new Promise((done) => execFile(command, [...args, file], { cwd, timeout: 10_000 }, (failed, out) => done(failed ? out.trim() : "")));
}

export default function (pi: ExtensionAPI) {
	const unseen = new Set<string>();

	pi.on("before_agent_start", () => unseen.clear());

	pi.on("tool_result", async (event, ctx) => {
		if (event.content.some((part) => part.type === "image")) unseen.clear();
		// Before the error check, because a failed test at the end of a command does not undo the change.
		for (const file of screens(event.toolName, event.input)) unseen.add(file);
		// Edits are not linted, so a small change in an old file does not turn into a clean-up.
		if (event.isError || event.toolName === "edit") return;

		const found: string[] = [];
		for (const file of written(event.toolName, event.input)) {
			if (!/\.(py|md|tex)$/.test(file) || OWN_NOTES.test(file)) continue;
			const hits = await lint(file, ctx.cwd);
			if (hits) found.push(`[Automatic check of ${file}, fix what is right before handing over]\n${hits.slice(0, 1500)}`);
		}
		if (found.length) return { content: [...event.content, { type: "text", text: found.join("\n\n") }] };
	});

	// An answer that comes before a look at the changed screens is sent back once.
	pi.on("turn_end", (event) => {
		if (!unseen.size || event.outcome !== "completed" || event.toolResults.length) return;
		const content = `[Automatic check] You changed ${[...unseen].slice(0, 5).join(", ")} and have not looked at the result since. Open it running with \`shoot ADDRESS\`: it takes pictures at desktop and phone width and lists what sticks out. Read the pictures and fix what is wrong. Then send your final report again, with what you saw. If there is nothing to look at, say so in one line.`;
		unseen.clear();
		return { entries: [...event.entries, { type: "custom_message", customType: "look", display: false, content }], continue: true };
	});
}

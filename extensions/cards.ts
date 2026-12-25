// Learning cards: a question from earlier work shows above the editor while the agent works. alt+c answers it, /review asks all that are due.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { Type } from "typebox";

const CARDS = join(homedir(), "learning", "cards.jsonl");
const GAPS = [1, 3, 7, 21, 60]; // days until a card comes back, it retires after the last one
const HOUR = 3_600_000;
const PER_DAY = 8;
const SHORT = 200; // characters, longer cards wait for /review

interface Card {
	q: string;
	a: string;
	why: string;
	created: string;
	session: string;
	step: number;
	due: string;
	done: boolean;
	seen?: number;
}

function today(offsetDays = 0): string {
	const d = new Date();
	d.setDate(d.getDate() + offsetDays);
	return d.toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
}

function load(): Card[] {
	if (!existsSync(CARDS)) return [];
	return readFileSync(CARDS, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

function add(q: string, a: string, why: string, ctx: any) {
	const card: Card = { q, a, why, created: today(), session: ctx.sessionManager.getSessionFile() ?? "", step: 0, due: today(GAPS[0]), done: false };
	mkdirSync(dirname(CARDS), { recursive: true });
	appendFileSync(CARDS, `${JSON.stringify(card)}\n`);
}

// Reads the file again first, because other pi windows write to it too.
function change(card: Card, fields: Partial<Card>) {
	const cards = load().map((c) => (c.q === card.q && c.created === card.created ? { ...c, ...fields } : c));
	writeFileSync(CARDS, cards.map((c) => `${JSON.stringify(c)}\n`).join(""));
}

function due(): Card[] {
	return load()
		.filter((c) => !c.done && c.due <= today())
		.sort((a, b) => (a.seen ?? 0) - (b.seen ?? 0) || b.created.localeCompare(a.created));
}

// At most one card per quarter of an hour and eight a day, over all windows.
function next(): Card | undefined {
	const ages = load().map((c) => Date.now() - (c.seen ?? 0));
	if (ages.some((age) => age < HOUR / 4) || ages.filter((age) => age < 24 * HOUR).length >= PER_DAY) return;
	return due().find((c) => c.q.length <= SHORT);
}

export default function (pi: ExtensionAPI) {
	let waiting: Card | undefined;
	let timer: NodeJS.Timeout | undefined;

	function show(ctx: any, card: Card) {
		waiting = card;
		ctx.ui.setWidget("card", (_tui: any, theme: any) => new Text(`${theme.fg("accent", "While you wait")}  ${card.q}  ${theme.fg("dim", "alt+c to answer")}`, 1, 0));
	}

	function hide(ctx: any) {
		waiting = undefined;
		ctx.ui.setWidget("card", undefined);
	}

	// Returns false when the user leaves the card.
	async function ask(card: Card, ctx: any): Promise<boolean> {
		const said = await ctx.ui.input(card.q, "Type what you remember. Enter shows the answer");
		if (said === undefined) return false;
		const verdict = await ctx.ui.select(`${card.a}\n${card.why}\n\nYou said: ${said || "(nothing)"}`, ["Got it", "Missed", "Dig in", "Drop this card"]);
		if (verdict === undefined) return false;
		const step = verdict === "Got it" ? card.step + 1 : 0;
		change(card, { step, due: today(GAPS[step]), done: verdict === "Drop this card" || step === GAPS.length });
		if (verdict === "Dig in") {
			const request = [
				`Teach me this one. Question: ${card.q}`,
				`Answer: ${card.a}`,
				card.why,
				`I said: ${said || "nothing"}`,
				`Say what is wrong or missing in mine, then build it up from something I already accept. It comes from the chat in ${card.session}, if you need the setting.`,
			];
			pi.sendUserMessage(request.join("\n"), { deliverAs: "followUp" });
		}
		return true;
	}

	// Popups share one lock, see ask-user-question.ts.
	const alone = (fn: () => Promise<void>): Promise<void> => (globalThis as any).__piSharedUiLock?.withLock(fn) ?? fn();

	pi.on("before_agent_start", (event, ctx) => {
		if (ctx.mode !== "tui" || event.messageType !== "user") return;
		hide(ctx);
		clearTimeout(timer);
		timer = setTimeout(() => {
			const card = next();
			if (!card) return;
			change(card, { seen: Date.now() });
			show(ctx, card);
		}, 10_000);
	});
	pi.on("agent_end", () => clearTimeout(timer));
	pi.on("session_shutdown", () => clearTimeout(timer));

	pi.on("tool_result", (event: any, ctx) => {
		const quiz = event.details;
		if (event.toolName !== "quiz" || quiz?.status !== "answered" || quiz.correct) return;
		const right = quiz.options.filter((option: any) => quiz.correctIndices.includes(option.index)).map((option: any) => option.label);
		add(quiz.context ? `${quiz.question}\n${quiz.context}` : quiz.question, right.join("; "), quiz.explanation, ctx);
	});

	pi.registerTool({
		name: "save_card",
		label: "save card",
		description: "Keep one question about the work just done. The user answers it from memory days later.",
		promptSnippet: "Keep one question about finished work for the user to answer days later",
		promptGuidelines: [
			"Use save_card once, just before the final reply, when one idea decided the result of real work: the cause of a bug, why a method won or lost, a number that surprised. Skip it for chores, lookups, chat and taste.",
			"A save_card question asks why it is so, or what would break or flip it. It makes sense a month later to someone who forgot this chat, so it names the setting in half a sentence. Never ask for a name, path, number or command. Do not mention the card in the reply.",
		],
		parameters: Type.Object({
			question: Type.String({ description: "One idea, under 40 words" }),
			answer: Type.String({ description: "Under 40 words, with the reason" }),
		}),
		async execute(_id, { question, answer }, _signal, _update, ctx) {
			add(question, answer, "", ctx);
			return { content: [{ type: "text", text: "Saved." }], details: {} };
		},
		renderCall: ({ question }, theme) => new Text(`${theme.fg("accent", "Kept for later")}  ${question ?? ""}`, 0, 0),
		renderResult: () => new Text("", 0, 0),
	});

	pi.registerShortcut("alt+c", {
		description: "Answer the card shown while waiting",
		handler: (ctx) =>
			alone(async () => {
				const card = waiting;
				if (!card) return;
				hide(ctx);
				if (!(await ask(card, ctx))) show(ctx, card);
			}),
	});

	pi.registerCommand("review", {
		description: "Answer the due cards one after another",
		handler: (_args, ctx) =>
			alone(async () => {
				const cards = due().slice(0, 10);
				if (cards.length === 0) ctx.ui.notify("No cards due", "info");
				for (const card of cards) if (!(await ask(card, ctx))) break;
			}),
	});
}

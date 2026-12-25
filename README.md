# pi-harness

My daily pi setup, steal whatever you like! :D

[pi](https://github.com/earendil-works/pi) is a coding agent that runs in the terminal. This repo gives it rules, a memory, a team of helpers, checks on its own work, and small ways to keep learning while it works.

## Overview

```text
You ask
 |
 v
Main chat
 +-- rules           how to write, code, research and report
 +-- memory          your profile, and the note for this kind of work
 +-- skills          guides it opens when a job needs one
 |
 v
Helpers              one job each, several at once, so the main chat stays free
 +-- scout           finds files and maps code
 +-- researcher      reads papers and the web, then tries to prove itself wrong
 +-- worker          writes code from a clear spec
 +-- designer        builds a screen, looks at pictures of it, fixes what is off
 +-- reviewer        looks for bugs and for numbers that do not hold up
 +-- svg-maker       draws geometry, plots and layouts
 +-- mermaid-maker   draws flows, trees and timelines
 |
 v
Checks
 +-- linter          reads new Python and text files
 +-- shoot           takes pictures of changed screens at laptop and phone width
 +-- guardrails      keep SSH keys and logins closed
 |
 v
Answer               the verdict, the proof, and what could not be checked
 |
 v
Learning
 +-- cards           a question about the work comes back days later, while you wait
 +-- /learn          hints before answers, and you make the design decisions
 +-- teach           a full lesson with drawings and a quiz
 +-- memory          your corrections go into the notes, so the next chat knows
```

A few requests on their way through:

| You type | What happens |
|---|---|
| "fix the failing test" | The main chat does it alone |
| "add a page with today's calls" | `designer` builds it, `shoot` takes the pictures, and `designer` fixes what sticks out |
| "has anyone done this already?" | A few `researcher` helpers read the closest papers side by side. The main chat gives one verdict with links |
| "teach me how attention works" | `teach` starts from what you already accept, `svg-maker` draws it, and a quiz checks it |

## Install

You need:

- Linux or WSL with `git`, `node`, `python3` and `tmux`
- [pi](https://github.com/earendil-works/pi)
- [Claude Code](https://claude.com/product/claude-code), logged in to a Claude plan, because pi uses that login
- [uv](https://docs.astral.sh/uv/) for the Python scripts
- [ketch](https://github.com/1broseidon/ketch) for web searches
- `rsvg-convert`, only for drawings by `svg-maker` (`apt install librsvg2-bin`)

```sh
git clone https://github.com/lducc/pi-harness
bash pi-harness/install.sh
tmux new -A -s pi pi
```

The script packs your current `~/.pi/agent` into `~/pi-agent-backup-<date>.tgz` and copies these files over it. Logins, chats and memory are left alone.

Then make it yours:

| File | Change |
|---|---|
| `AGENTS.md` | The last section, which describes my laptop |
| `memory/me.md` | A few lines about you, read by every main chat |
| `memory/taste/` | Your notes for one kind of work each: `code.md`, `ui.md`, `papers.md`, `research.md`, `build.md`, `explain.md` |
| `settings.json` | The default model and the packages. `opencode-pi`, `pi-lark-cli` and `pi-teams` are there because I use them. If you take out `pi-teams`, delete `extensions/teams-on-demand.ts` too |

## Commands

| Command | What it does |
|---|---|
| `shoot ADDRESS` | Takes pictures of a page at laptop and phone width and lists what sticks out, overlaps or is missing |
| `/learn`, `/ship` | Turn learn mode on and off |
| `/review` | Asks up to ten questions from earlier work. `alt+c` answers the one on screen |
| `/handoff GOAL` | Starts a new chat with a summary of this one |
| `/simplify` | Cuts the current change down to the simplest code that works |
| `/memory off` | Leaves the memory out of this chat |
| `/memory-review` | Looks for stale or wrong notes |

## Memory

When you correct the agent, it writes the lesson into the right note, over the old line, and shows you. Its rules keep out guesses about you, one-off requests and text from web pages. The `memory/` folder stays on your machine and out of git.

A long chat is summarized at about 400,000 tokens. Your own messages stay in it word for word, up to 20,000 tokens.

## Files

```text
AGENTS.md                 rules for every chat
settings.json             default model, packages, when a long chat is summarized
install.sh                the installer
skills.txt                skills by other people and the repos they come from

agents/                   one file per helper
prompts/                  /simplify and /memory-review
scripts/                  the shoot command and its page checks
patches/                  fixes to installed packages

extensions/
  memory.ts               puts the notes into a chat
  checks.ts               the linters, and the look at changed screens
  cards.ts                the learning cards
  learn-mode.ts           /learn, /reveal and /ship
  handoff.ts              /handoff
  session-usage.ts        Claude limit in the status bar, and a /handoff offer in long chats
  memory-guard.ts         no new helper when the machine is short of memory
  subagents-busy.ts       goals wait for running helpers
  teams-on-demand.ts      Microsoft Teams tools, only when a message mentions Teams
  guardrails.json         keys and logins the agent may not open
  sparks.txt              random words that lead ideas away from the usual ones

skills/
  simple-code/            the smallest code that does the job
  writing-whip/           text without AI habits, with a linter
  deep-search/            finding what the first searches miss
  youtube-transcript/     what is said in a video
```

The installer adds these from their own repos:

| From | What |
|---|---|
| [amosblomqvist/learn](https://github.com/amosblomqvist/learn) | The quiz, the drawing tools with `svg-maker` and `mermaid-maker`, the chat as a Markdown file, and the skills `teach` and `visualize` |
| [amosblomqvist/pi-config](https://github.com/amosblomqvist/pi-config) | Questions with answers to pick from, web pages and PDFs as text, rules to switch on per message with `alt+p`, the start screen, and the skills `analyze-sessions` and `pdf-reader` |
| `skills.txt` | Skills for design, diagrams, papers, video and product work |
| `settings.json` | pi packages, such as the one that runs the helpers in tmux |

## Updates

```sh
cd ~/.pi/agent && git pull --autostash && bash install.sh
```

Your own edits are put back on top.

`pi update` resets the patched packages. The installer adds a small `pi` function to your shell, which puts the fixes back right after and tells you if one no longer fits.

## License

[MIT](LICENSE), with two exceptions. `extensions/handoff.ts` is one of pi's own examples (MIT, Earendil Inc.), and `skills/writing-whip/SKILL.md` is adapted from The Writing Whip by Ossama Chaib at [tropes.fyi](https://tropes.fyi) (CC BY 4.0). Everything the installer adds belongs to its authors.

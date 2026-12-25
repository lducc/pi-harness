#!/usr/bin/env bash
# Puts this setup into ~/.pi/agent. Logins, chats and memory are left alone.
set -euo pipefail
A="$HOME/.pi/agent"
REPO="${1:-https://github.com/lducc/pi-harness.git}"

for tool in pi claude git node python3 tmux uv ketch; do
  command -v "$tool" >/dev/null || { echo "$tool is missing, see Install in the README"; exit 1; }
done

mkdir -p "$A" "$HOME/tools" "$HOME/.local/bin"
cd "$A"
if [ ! -d .git ]; then
  tar czf "$HOME/pi-agent-backup-$(date +%F).tgz" --exclude=sessions --exclude=npm --exclude=install --exclude=auth.json -C "$HOME/.pi" agent
  git init -qb main
  git remote add origin "$REPO"
  # pi keeps an ID and version numbers of this machine in settings.json, git should not see them
  git config filter.settings.clean 'node -p "const { deviceId, lastChangelogVersion, extensionChangelogVersions, ...rest } = JSON.parse(fs.readFileSync(0)); JSON.stringify(rest, null, 2)"'
  echo "settings.json filter=settings" > .git/info/attributes
  git fetch -q origin main
  git checkout -f -B main origin/main
fi

# Parts by Amos Blomqvist, copied from his repos as his README suggests, with a few settings changed
T=$(mktemp -d)
copy() { # repo, commit, files
  git clone -q "https://github.com/amosblomqvist/$1" "$T/$1"
  git -C "$T/$1" checkout -q "$2"
  (cd "$T/$1" && cp -R --parents "${@:3}" "$A")
}
copy pi-config f82da56 extensions/{ask-user-question.ts,custom-header.ts,prompt-snippets,web-fetch} skills/{analyze-sessions,pdf-reader}
copy learn 7cfd894 extensions/{quiz.ts,md-log.ts,visual-tools} skills/{teach,visualize} agents/{mermaid-maker,svg-maker}.md
rm -rf "$T"
sed -i 's|^model: .*|model: claude-bridge/claude-sonnet-5-5|; s|^thinking: .*|thinking: low|' agents/{mermaid-maker,svg-maker}.md
sed -i 's/alt+s/alt+p/' extensions/prompt-snippets/index.ts
sed -i 's|^description: .*|description: Teach the user a topic so it locks in and is understood, not just memorized. Use for a lesson, for learning a topic properly, or when a short explanation did not land. A quick explanation in the chat does not need it.|' skills/teach/SKILL.md
npm install --silent --prefix extensions/web-fetch
rm extensions/visual-tools/package*.json # they point at a folder on his computer
npm install --silent --prefix extensions/visual-tools @mermaid-js/mermaid-cli@11

# Skills by other people, from their own repos
grep -v '^#' skills.txt | while read -r repo names; do
  npx -y skills add "$repo" --global --yes --agent pi --skill $names </dev/null
done

# Memory stays on each machine and starts with empty notes
note() { printf -- '---\ndescription: %s\n---\n# %s\n' "$3" "$2" > "memory/$1"; }
if [ ! -e memory ]; then
  mkdir -p memory/setup memory/taste memory/research
  note me.md Me "Who the user is and how to work with them"
  note setup/machine.md Machine "This machine: hardware, system, tools, pi setup"
  note setup/projects.md Projects "Projects on this machine: path, purpose, state"
  note setup/decisions.md Decisions "Dated setup decisions, with the reason for each"
fi

ln -sfn "$A/scripts/shoot.py" "$HOME/.local/bin/shoot"
uvx playwright@1.66.0 install chromium
uv tool install -q ruff

# Claude reads pictures itself, so the image package only has to paste them
[ -e vision.json ] || echo '{ "enabled": false }' > vision.json
[ -d "$HOME/tools/vibe-wise" ] || git clone -q https://github.com/lducc/vibe-wise.git "$HOME/tools/vibe-wise"
command pi update --extensions
patches/apply.sh

RC="$HOME/.$(basename "$SHELL")rc"
grep -qs pi-shell.sh "$RC" || echo '. ~/.pi/agent/patches/pi-shell.sh' >> "$RC"
echo "Done. Open a new shell, start pi inside tmux, and ask it to fill in memory/me.md and memory/setup/."

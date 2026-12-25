#!/usr/bin/env bash
# Gives Opus 5.6 and Sonnet 5.6 their full 1M window in pi-claude-bridge. Safe to run again.
file="${1:-$HOME/.pi/agent/npm/node_modules/pi-claude-bridge/src/models.ts}"
list='^const MEASURED_ONE_M = new Set(\['
has() { sed -n "/$list/,/^\]/p" "$file" | grep -q "\"$1\""; }

for model in claude-opus-5-6 claude-sonnet-5-6; do
  if has "$model"; then
    echo "1M context $model: already applied"
    continue
  fi
  sed -i "/$list/a\\	\"$model\"," "$file"
  has "$model" || { echo "1M context $model: FAILED, models.ts has changed" >&2; exit 1; }
  echo "1M context $model: applied"
done

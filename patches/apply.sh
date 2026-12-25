#!/usr/bin/env bash
# Puts my fixes back into the installed packages, because `pi update` resets them. Safe to run again.
# Each patch is named after the package it belongs to.
cd "$HOME/.pi/agent/patches" || exit
failed=0
for patch in *.patch; do
  package=$(echo ../git/github.com/*/"${patch%.patch}")
  if git -C "$package" apply --reverse --check "$PWD/$patch" 2>/dev/null; then
    echo "$patch: already applied"
  elif git -C "$package" apply "$PWD/$patch"; then
    echo "$patch: applied"
  else
    echo "$patch: FAILED, the package has changed, so the patch has to be made again" >&2
    failed=1
  fi
done
./claude-1m-context.sh || failed=1
exit $failed

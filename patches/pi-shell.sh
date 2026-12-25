# Sourced by the shell rc. pi update resets the patched packages, so put the fixes back right after.
pi() {
  command pi "$@" || return
  [ "${1:-}" != update ] || ~/.pi/agent/patches/apply.sh
}

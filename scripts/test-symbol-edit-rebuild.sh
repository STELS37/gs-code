#!/bin/sh
# Pure-POSIX integration test: gs-query + gs-patch + gs build --incremental
# Measures end-to-end edit-rebuild cycle time on a temp copy of apps/pure-gs/myvpn/main.gs (ms).
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
GS_CLI="$REPO_ROOT/scripts/gs"
MYVPN_SRC="$REPO_ROOT/apps/pure-gs/myvpn/main.gs"

TMPDIR_I="$(mktemp -d "${TMPDIR:-/tmp}/gs-edit-rebuild.XXXXXX")"
trap 'rm -rf "$TMPDIR_I"' EXIT HUP INT TERM

WORK="$TMPDIR_I/myvpn.gs"
REPL="$TMPDIR_I/repl.gs"
REPL_MOD="$TMPDIR_I/repl_mod.gs"
OUT_ELF="$TMPDIR_I/myvpn.elf"
CACHE_DIR="$TMPDIR_I/cas_cache"
mkdir -p "$CACHE_DIR"
cp "$MYVPN_SRC" "$WORK"

now_ms() { date +%s%3N; }

# 1. Cold incremental build
T0="$(now_ms)"
GS_INCREMENTAL_CACHE_DIR="$CACHE_DIR" "$GS_CLI" build --incremental "$WORK" "$OUT_ELF" >/dev/null
T1="$(now_ms)"
COLD_MS=$((T1 - T0))

# 2. Warm rebuild (no edit -> CAS HIT)
T2="$(now_ms)"
GS_INCREMENTAL_CACHE_DIR="$CACHE_DIR" "$GS_CLI" build --incremental "$WORK" "$OUT_ELF" >/dev/null
T3="$(now_ms)"
WARM_MS=$((T3 - T2))

# 3. Symbol-level edit-rebuild loop: gs-query -> edit -> gs-patch -> gs build --incremental
T4="$(now_ms)"
Q_STATS="$("$GS_CLI" query "$WORK" mvpn_v326_cd_s --stats)"
"$GS_CLI" query "$WORK" mvpn_v326_cd_s --raw > "$REPL"
sed 's/: 30);/: 45);/' "$REPL" > "$REPL_MOD"
"$GS_CLI" patch "$WORK" mvpn_v326_cd_s "$REPL_MOD" >/dev/null
T5="$(now_ms)"
EDIT_MS=$((T5 - T4))

T6="$(now_ms)"
GS_INCREMENTAL_CACHE_DIR="$CACHE_DIR" "$GS_CLI" build --incremental "$WORK" "$OUT_ELF" >/dev/null
T7="$(now_ms)"
REBUILD_MS=$((T7 - T6))
TOTAL_EDIT_REBUILD_MS=$((T7 - T4))

# 4. Restore original via gs-patch -> warm cache hit again
"$GS_CLI" patch "$WORK" mvpn_v326_cd_s "$REPL" >/dev/null
T8="$(now_ms)"
GS_INCREMENTAL_CACHE_DIR="$CACHE_DIR" "$GS_CLI" build --incremental "$WORK" "$OUT_ELF" >/dev/null
T9="$(now_ms)"
RESTORE_HIT_MS=$((T9 - T8))

case "$Q_STATS" in
  "GS_QUERY=PASS "*"savings_pct="*) ;;
  *) echo "GS_EDIT_REBUILD_LOOP=FAIL (bad query stats: $Q_STATS)" >&2; exit 1 ;;
esac

echo "$Q_STATS"
echo "GS_EDIT_REBUILD_LOOP=PASS cold_ms=${COLD_MS} warm_ms=${WARM_MS} query_patch_ms=${EDIT_MS} rebuild_ms=${REBUILD_MS} total_edit_rebuild_ms=${TOTAL_EDIT_REBUILD_MS} restore_hit_ms=${RESTORE_HIT_MS}"

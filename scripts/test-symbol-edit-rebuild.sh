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
GS_INCREMENTAL_CACHE_DIR="$CACHE_DIR" "$GS_CLI" build --incremental "$WORK" "$OUT_ELF" --ordinal -1 --regions 0 --scalars 15 --bool-mask 0 --scalar-result >/dev/null
T1="$(now_ms)"
COLD_MS=$((T1 - T0))

# 2. Warm rebuild (no edit -> CAS HIT)
T2="$(now_ms)"
GS_INCREMENTAL_CACHE_DIR="$CACHE_DIR" "$GS_CLI" build --incremental "$WORK" "$OUT_ELF" --ordinal -1 --regions 0 --scalars 15 --bool-mask 0 --scalar-result >/dev/null
T3="$(now_ms)"
WARM_MS=$((T3 - T2))

# 3. Symbol-level edit-rebuild loop: gs-query -> edit -> gs-patch -> gs build --incremental
T4="$(now_ms)"
Q_STATS="$("$GS_CLI" query "$WORK" mvpn_v326_hi --stats)"
"$GS_CLI" query "$WORK" mvpn_v326_hi --raw > "$REPL"
sed 's/: 10)/: 15)/' "$REPL" > "$REPL_MOD"
"$GS_CLI" patch "$WORK" mvpn_v326_hi "$REPL_MOD" >/dev/null
T5="$(now_ms)"
EDIT_MS=$((T5 - T4))

T6="$(now_ms)"
GS_INCREMENTAL_CACHE_DIR="$CACHE_DIR" "$GS_CLI" build --incremental "$WORK" "$OUT_ELF" --ordinal -1 --regions 0 --scalars 15 --bool-mask 0 --scalar-result >/dev/null
T7="$(now_ms)"
REBUILD_MS=$((T7 - T6))
TOTAL_EDIT_REBUILD_MS=$((T7 - T4))

# 4. Restore original via gs-patch -> warm cache hit again
"$GS_CLI" patch "$WORK" mvpn_v326_hi "$REPL" >/dev/null
T8="$(now_ms)"
GS_INCREMENTAL_CACHE_DIR="$CACHE_DIR" "$GS_CLI" build --incremental "$WORK" "$OUT_ELF" --ordinal -1 --regions 0 --scalars 15 --bool-mask 0 --scalar-result >/dev/null
T9="$(now_ms)"
RESTORE_HIT_MS=$((T9 - T8))

case "$Q_STATS" in
  "GS_QUERY=PASS "*"savings_pct="*) ;;
  *) echo "GS_EDIT_REBUILD_LOOP=FAIL (bad query stats: $Q_STATS)" >&2; exit 1 ;;
esac

echo "$Q_STATS"
echo "GS_EDIT_REBUILD_LOOP=PASS cold_ms=${COLD_MS} warm_ms=${WARM_MS} query_patch_ms=${EDIT_MS} rebuild_ms=${REBUILD_MS} total_edit_rebuild_ms=${TOTAL_EDIT_REBUILD_MS} restore_hit_ms=${RESTORE_HIT_MS}"

# 5. End-to-end unified CLI check: gs query -> gs patch --dedup --rebuild -> gs run
E2E_ELF="$TMPDIR_I/myvpn_e2e.elf"
GS_INCREMENTAL_CACHE_DIR="$CACHE_DIR" "$GS_CLI" patch "$WORK" mvpn_v326_hi "$REPL" --dedup --rebuild "$E2E_ELF" --ordinal -1 --regions 0 --scalars 15 --bool-mask 0 --scalar-result >/dev/null
SHA_ELF="$REPO_ROOT/selfhost-pure-gs/bin/gs_sha256.elf"
set -- $("$SHA_ELF" "$OUT_ELF"); H_OUT="$1"
set -- $("$SHA_ELF" "$E2E_ELF"); H_E2E="$1"
[ "$H_OUT" = "$H_E2E" ] || { echo "GS_EDIT_REBUILD_LOOP=FAIL (parity mismatch: $H_OUT != $H_E2E)" >&2; exit 1; }
RUN_CANON="$("$GS_CLI" run myvpn 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0)"
RUN_E2E="$("$GS_CLI" run "$E2E_ELF" 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0)"
[ "$RUN_CANON" = "$RUN_E2E" ] || { echo "GS_EDIT_REBUILD_LOOP=FAIL (run mismatch: $RUN_CANON != $RUN_E2E)" >&2; exit 1; }
echo "GS_E2E_QUERY_PATCH_RUN=PASS elf_sha256=$H_E2E out=$RUN_E2E restore_hit_ms=${RESTORE_HIT_MS}"

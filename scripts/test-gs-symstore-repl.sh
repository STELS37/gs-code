#!/bin/sh
# Pure-POSIX test for zero-libc delta-sync replication (gs_symstore_cas.elf export/import/objects
# + gs-symstore-repl.sh dispatcher). Zero Python/Node/JS.
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
TOOL_DIR="$REPO_ROOT/tools/gs-symbol-store"
CAS_ELF="$TOOL_DIR/gs_symstore_cas.elf"
REPL_SH="$TOOL_DIR/gs-symstore-repl.sh"

TMPD="$(mktemp -d "${TMPDIR:-/tmp}/gs-symstore-repl-test.XXXXXX")"
trap 'rm -rf "$TMPD"' EXIT HUP INT TERM

SA="$TMPD/store_a"
SB="$TMPD/store_b"
SC="$TMPD/store_c"

# 1. Populate source store A with 3 symbols + snapshot S1
env -i PATH="" "$CAS_ELF" init "$SA" >/dev/null
printf 'fn s1(x:int) -> int = x + 1;\n' | env -i PATH="" "$CAS_ELF" put "$SA" s1 - --expect-sha256 NONE --json >/dev/null
printf 'fn s2(x:int) -> int = x + 2;\n' | env -i PATH="" "$CAS_ELF" put "$SA" s2 - --expect-sha256 NONE --json >/dev/null
printf 'fn s3(x:int) -> int = x + 3;\n' | env -i PATH="" "$CAS_ELF" put "$SA" s3 - --expect-sha256 NONE --json >/dev/null
S1_OUT="$(env -i PATH="" "$CAS_ELF" snapshot create "$SA" --json)"
S1_SHA="$(printf '%s\n' "$S1_OUT" | sed -n 's/.*"snapshot":"\([0-9a-f]\{64\}\)".*/\1/p')"
[ -n "$S1_SHA" ]

# 2. Full sync A -> empty B
SYNC1="$(sh "$REPL_SH" sync-local "$SA" "$SB" --json)"
printf '%s\n' "$SYNC1" | grep -q '"objects":3,"skipped":0,"refs":3,"snapshots":1'
printf '%s\n' "$SYNC1" | grep -q '"objects_new":3,"objects_dup":0,"refs_swapped":3,"snapshots_new":1'
env -i PATH="" "$CAS_ELF" snapshot verify "$SB" "$S1_SHA" --json | grep -q '"symbols":3'
env -i PATH="" "$CAS_ELF" get "$SB" s2 | grep -q 'x + 2'

# 3. Mutate s2 + add s4 + snapshot S2 on A
S2_PREV="$(env -i PATH="" "$CAS_ELF" get "$SA" s2 --sha-only)"
printf 'fn s2(x:int) -> int = x + 200;\n' | env -i PATH="" "$CAS_ELF" put "$SA" s2 - --expect-sha256 "$S2_PREV" --json >/dev/null
printf 'fn s4(x:int) -> int = x + 4;\n' | env -i PATH="" "$CAS_ELF" put "$SA" s4 - --expect-sha256 NONE --json >/dev/null
S2_OUT="$(env -i PATH="" "$CAS_ELF" snapshot create "$SA" --json)"
S2_SHA="$(printf '%s\n' "$S2_OUT" | sed -n 's/.*"snapshot":"\([0-9a-f]\{64\}\)".*/\1/p')"
[ -n "$S2_SHA" ] && [ "$S2_SHA" != "$S1_SHA" ]

# 4. Delta sync A -> B: MUST skip 3 existing objects and send ONLY 2 new ones!
SYNC2="$(sh "$REPL_SH" sync-local "$SA" "$SB" --json)"
printf '%s\n' "$SYNC2" | grep -q '"objects":2,"skipped":3,"refs":4,"snapshots":2'
printf '%s\n' "$SYNC2" | grep -q '"objects_new":2,"objects_dup":0,"refs_swapped":4,"snapshots_new":1'
env -i PATH="" "$CAS_ELF" snapshot verify "$SB" "$S2_SHA" --json | grep -q '"symbols":4'
env -i PATH="" "$CAS_ELF" get "$SB" s2 | grep -q 'x + 200'
env -i PATH="" "$CAS_ELF" get "$SB" s4 | grep -q 'x + 4'

# 5. Deterministic parity: B snapshot matches A snapshot
SB_S2_OUT="$(env -i PATH="" "$CAS_ELF" snapshot create "$SB" --json)"
SB_S2_SHA="$(printf '%s\n' "$SB_S2_OUT" | sed -n 's/.*"snapshot":"\([0-9a-f]\{64\}\)".*/\1/p')"
[ "$SB_S2_SHA" = "$S2_SHA" ]

# 6. Export full bundle + dry-run import on fresh C (must leave C empty)
env -i PATH="" "$CAS_ELF" export "$SA" "$TMPD/full.gssr" --json | grep -q '"status":"OK"'
DRY_OUT="$(env -i PATH="" "$CAS_ELF" import "$SC" "$TMPD/full.gssr" --dry-run --json)"
printf '%s\n' "$DRY_OUT" | grep -q '"dry_run":true'
[ ! -d "$SC/refs" ]

# 7. Idempotent re-import on B succeeds with objects_dup=5
REIMP="$(env -i PATH="" "$CAS_ELF" import "$SB" "$TMPD/full.gssr" --json)"
printf '%s\n' "$REIMP" | grep -q '"objects_new":0,"objects_dup":5'

# 8. Integrity-check negative test: flip 1 byte in bundle -> MUST fail rc=3 with E_BUNDLE_CORRUPT
cp "$TMPD/full.gssr" "$TMPD/corrupt.gssr"
printf 'X' | dd of="$TMPD/corrupt.gssr" bs=1 seek=20 conv=notrunc status=none
set +e
BAD_OUT="$(env -i PATH="" "$CAS_ELF" import "$SC" "$TMPD/corrupt.gssr" 2>&1)"
BAD_RC=$?
set -e
[ "$BAD_RC" -eq 3 ] || { echo "FAIL: corrupt bundle rc=$BAD_RC (expected 3)" >&2; exit 1; }
case "$BAD_OUT" in
  GS_ERR\|E_BUNDLE_CORRUPT\|*) ;;
  *) echo "FAIL: unexpected corrupt error: $BAD_OUT" >&2; exit 1 ;;
esac
[ ! -d "$SC/refs" ]

echo "GS_SYMSTORE_REPL=PASS full_sync=3/3 delta_sync=2/5_skipped=3 snap_parity=EXACT dry_run=OK idempotent=5/5 neg_corrupt=RC3 zero_libc=1"

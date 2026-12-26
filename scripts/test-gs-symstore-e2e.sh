#!/bin/sh
# Pure-POSIX end-to-end test uniting gs_symbol_store_core.elf (query/deps/graph/invalidate)
# with gs_symstore_cas.elf (CAS/lease transactions, deterministic snapshots, reachability GC,
# and 1,000 concurrent disjoint transactions). Zero Python/Node/JS.
set -eu

_has_file() { while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *"$1"*) return 0 ;; esac; done < "$2"; return 1; }
_has_str() { case "$2" in *"$1"*) return 0 ;; esac; return 1; }

REPO_ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
TOOL_DIR="$REPO_ROOT/tools/gs-symbol-store"
CORE_SH="$TOOL_DIR/gs-symbol-store.sh"
CORE_ELF="$TOOL_DIR/gs_symbol_store_core.elf"
CAS_ELF="$TOOL_DIR/gs_symstore_cas.elf"

TMPDIR_E="$(mktemp -d "${TMPDIR:-/tmp}/gs-symstore-e2e.XXXXXX")"
trap 'rm -rf "$TMPDIR_E"' EXIT HUP INT TERM

STORE="$TMPDIR_E/store"
PDIR="$TMPDIR_E/proj"
S1000="$TMPDIR_E/stress1000"
mkdir -p "$PDIR"

# 0. Binary hygiene: zero-libc static ELFs via pure-GS oracle
OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "FAIL: missing oracle $OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
for elf in "$CORE_ELF" "$CAS_ELF"; do
  [ -x "$elf" ] || { echo "FAIL: missing $elf" >&2; exit 1; }
  _i="$(readelf -lW "$elf" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$elf" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$elf" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "FAIL: zero-libc oracle rejected $elf (rc=${1:-?} ok=${2:-?})" >&2
    exit 1
  fi
done

# 1. Create 3-symbol call graph: base_leaf <- mid_wrap <- top_entry
cat > "$PDIR/base.gs" << 'GS'
fn base_leaf(x:int) -> int =
  x + 1;
GS
cat > "$PDIR/mid.gs" << 'GS'
fn mid_wrap(x:int) -> int =
  base_leaf(x) * 2;
GS
cat > "$PDIR/top.gs" << 'GS'
fn top_entry(x:int) -> int =
  mid_wrap(x) + 10;
GS

# 2. Initialize CAS store and commit all 3 symbols (NONE CAS)
_has_str 'GS_SYMSTORE_CAS_INIT=OK' "$(env -i PATH="" "$CAS_ELF" init "$STORE")"
BASE_V1="$(env -i PATH="" "$CAS_ELF" put "$STORE" base_leaf "$PDIR/base.gs" --expect-sha256 NONE --json)"
MID_V1="$(env -i PATH="" "$CAS_ELF" put "$STORE" mid_wrap "$PDIR/mid.gs" --expect-sha256 NONE --json)"
TOP_V1="$(env -i PATH="" "$CAS_ELF" put "$STORE" top_entry "$PDIR/top.gs" --expect-sha256 NONE --json)"
_t="$BASE_V1"; _t="${_t#*\"sha256\":\"}"; BASE_SHA1="${_t%%\"*}"
_t="$MID_V1"; _t="${_t#*\"sha256\":\"}"; MID_SHA1="${_t%%\"*}"
_t="$TOP_V1"; _t="${_t#*\"sha256\":\"}"; TOP_SHA1="${_t%%\"*}"
[ -n "$BASE_SHA1" ] && [ -n "$MID_SHA1" ] && [ -n "$TOP_SHA1" ]

# 3. Core graph + invalidate on initial project
GRAPH_OUT="$("$CORE_SH" graph "$PDIR" --json)"
case "$GRAPH_OUT" in
  *'"files":3'*'"symbols":3'*'"from":"mid_wrap"'*'"to":"base_leaf"'*'"from":"top_entry"'*'"to":"mid_wrap"'*) ;;
  *) echo "FAIL: core graph unexpected: $GRAPH_OUT" >&2; exit 1 ;;
esac

# 4. Body-only mutation of base_leaf (same signature -> abi_changed:false)
cat > "$PDIR/base.gs" << 'GS'
fn base_leaf(x:int) -> int =
  x + 42;
GS
BASE_V2="$(env -i PATH="" "$CAS_ELF" put "$STORE" base_leaf "$PDIR/base.gs" --expect-sha256 "$BASE_SHA1" --json)"
case "$BASE_V2" in
  *'"changed":1'*'"abi_changed":0'*) ;;
  *) echo "FAIL: body-only mutation unexpected: $BASE_V2" >&2; exit 1 ;;
esac
_t="$BASE_V2"; _t="${_t#*\"sha256\":\"}"; BASE_SHA2="${_t%%\"*}"
[ "$BASE_SHA2" != "$BASE_SHA1" ]

# 5. Stale CAS must fail with rc=3 and GS_ERR|E_CAS_CONFLICT
set +e
STALE_OUT="$(env -i PATH="" "$CAS_ELF" put "$STORE" base_leaf "$PDIR/base.gs" --expect-sha256 "$BASE_SHA1" 2>&1)"
STALE_RC=$?
set -e
[ "$STALE_RC" -eq 3 ] || { echo "FAIL: stale CAS rc=$STALE_RC" >&2; exit 1; }
case "$STALE_OUT" in
  GS_ERR\|E_CAS_CONFLICT\|base_leaf\|*) ;;
  *) echo "FAIL: stale CAS error unexpected: $STALE_OUT" >&2; exit 1 ;;
esac

# 6. Deterministic snapshot (repeat must yield exact same SHA-256)
SNAP_A="$(env -i PATH="" "$CAS_ELF" snapshot create "$STORE" --json)"
SNAP_B="$(env -i PATH="" "$CAS_ELF" snapshot create "$STORE" --json)"
_t="$SNAP_A"; _t="${_t#*\"snapshot\":\"}"; SNAP_SHA_A="${_t%%\"*}"
_t="$SNAP_B"; _t="${_t#*\"snapshot\":\"}"; SNAP_SHA_B="${_t%%\"*}"
[ -n "$SNAP_SHA_A" ] && [ "$SNAP_SHA_A" = "$SNAP_SHA_B" ]

# Snapshot list & verify
_has_str "$SNAP_SHA_A" "$(env -i PATH="" "$CAS_ELF" snapshot list "$STORE" --json)"
_has_str '"symbols":3' "$(env -i PATH="" "$CAS_ELF" snapshot verify "$STORE" "$SNAP_SHA_A" --json)"

# 7. ABI change on base_leaf -> abi_changed:true -> core invalidate -> parallel CAS updates on mid_wrap & top_entry
cat > "$PDIR/base.gs" << 'GS'
fn base_leaf(x:int, k:int) -> int =
  x + k;
GS
BASE_V3="$(env -i PATH="" "$CAS_ELF" put "$STORE" base_leaf "$PDIR/base.gs" --expect-sha256 "$BASE_SHA2" --json)"
case "$BASE_V3" in
  *'"changed":1'*'"abi_changed":1'*) ;;
  *) echo "FAIL: ABI change unexpected: $BASE_V3" >&2; exit 1 ;;
esac

INV_OUT="$("$CORE_SH" invalidate "$PDIR" base_leaf --json)"
case "$INV_OUT" in
  *'"invalidated_count":3'*'"symbol":"base_leaf"'*'"symbol":"mid_wrap"'*'"symbol":"top_entry"'*) ;;
  *) echo "FAIL: core invalidate unexpected: $INV_OUT" >&2; exit 1 ;;
esac

cat > "$PDIR/mid.gs" << 'GS'
fn mid_wrap(x:int) -> int =
  base_leaf(x, 7) * 2;
GS
cat > "$PDIR/top.gs" << 'GS'
fn top_entry(x:int) -> int =
  mid_wrap(x) + 20;
GS

# Parallel disjoint CAS updates
env -i PATH="" "$CAS_ELF" put "$STORE" mid_wrap "$PDIR/mid.gs" --expect-sha256 "$MID_SHA1" --json > "$TMPDIR_E/mid_p.json" &
PID_M=$!
env -i PATH="" "$CAS_ELF" put "$STORE" top_entry "$PDIR/top.gs" --expect-sha256 "$TOP_SHA1" --json > "$TMPDIR_E/top_p.json" &
PID_T=$!
wait "$PID_M"
wait "$PID_T"
_has_file '"status":"COMMIT"' "$TMPDIR_E/mid_p.json"
_has_file '"status":"COMMIT"' "$TMPDIR_E/top_p.json"

# At this point objects dir has:
#   3 live (v3 base, v2 mid, v2 top)
#   3 snapshot-pinned (v2 base, v1 mid, v1 top)
#   1 true orphan (v1 base)
# Total = 7 .sym objects.

# 8. GC --dry-run must find 1 orphan (v1 base) and preserve snapshot-pinned (3) + live (3)
GC_DRY="$(env -i PATH="" "$CAS_ELF" gc "$STORE" --dry-run --json)"
case "$GC_DRY" in
  *'"live":6'*'"scanned":7'*'"deleted":1'*'"dry_run":true'*) ;;
  *) echo "FAIL: gc --dry-run unexpected: $GC_DRY" >&2; exit 1 ;;
esac

# 9. Real GC (respecting snapshot) deletes ONLY the 1 orphan; snapshot verify still PASSes
GC_SNAP="$(env -i PATH="" "$CAS_ELF" gc "$STORE" --json)"
case "$GC_SNAP" in
  *'"live":6'*'"scanned":7'*'"deleted":1'*'"dry_run":false'*) ;;
  *) echo "FAIL: gc (pin snapshots) unexpected: $GC_SNAP" >&2; exit 1 ;;
esac
_has_str '"status":"OK"' "$(env -i PATH="" "$CAS_ELF" snapshot verify "$STORE" "$SNAP_SHA_A" --json)"

# 10. GC --ignore-snapshots deletes the 3 snapshot-only objects, keeps 3 live refs intact
GC_FORCE="$(env -i PATH="" "$CAS_ELF" gc "$STORE" --ignore-snapshots --json)"
case "$GC_FORCE" in
  *'"live":3'*'"scanned":6'*'"deleted":3'*'"dry_run":false'*) ;;
  *) echo "FAIL: gc --ignore-snapshots unexpected: $GC_FORCE" >&2; exit 1 ;;
esac

# Live index & gets still work after aggressive GC
IDX_OUT="$(env -i PATH="" "$CAS_ELF" index "$STORE" --json)"
_has_str '"count":3' "$IDX_OUT" || { echo "FAIL: index count: $IDX_OUT" >&2; exit 1; }
for s in base_leaf mid_wrap top_entry; do _has_str "\"$s\"" "$IDX_OUT" || { echo "FAIL: index missing $s: $IDX_OUT" >&2; exit 1; }; done
_has_str 'base_leaf(x:int, k:int)' "$(env -i PATH="" "$CAS_ELF" get "$STORE" base_leaf)"
_has_str 'base_leaf(x, 7)' "$(env -i PATH="" "$CAS_ELF" get "$STORE" mid_wrap)"
_has_str 'mid_wrap(x) + 20' "$(env -i PATH="" "$CAS_ELF" get "$STORE" top_entry)"

# Negative: snapshot verify must now detect dangling objects (since --ignore-snapshots removed them)
if env -i PATH="" "$CAS_ELF" snapshot verify "$STORE" "$SNAP_SHA_A" >/dev/null 2>&1; then
  echo "FAIL: snapshot verify should fail after --ignore-snapshots GC" >&2
  exit 1
fi

# 11. 1,000 concurrent disjoint transactions + 4-way CAS race check
STRESS_OUT="$(env -i PATH="" "$CAS_ELF" stress-1000 "$S1000" --json)"
case "$STRESS_OUT" in
  *'"status":"PASS"'*'"tx_ok":1000'*'"cas_race_ok":1'*'"cas_race_conflict":3'*'"indexed":1001'*'"leases_left":0'*) ;;
  *) echo "FAIL: stress-1000 unexpected: $STRESS_OUT" >&2; exit 1 ;;
esac

echo "GS_SYMSTORE_E2E=PASS graph=OK abi_invalidate=3 parallel_cas=2/2 snap_det=EXACT gc_dry=1/7 gc_snap_keep=6/7 gc_force_del=3/6 neg_dangling=OK stress_1000=1000/1000 zero_libc=1"

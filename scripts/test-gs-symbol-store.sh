#!/bin/sh
# Pure-POSIX smoke test for Shift #3 zero-libc Symbol Store (gs_symbol_store_core.elf)
# Verifies: query, deps (forward/reverse), cross-file graph, transitive invalidation,
# atomic patch round-trip, --expect-sha256 / --expect-file-sha256 mismatch rejection,
# --backup, stdin '-', and thin launcher hygiene (0 Node/Python/sed/grep/awk).
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
GS_CLI="$REPO_ROOT/scripts/gs"
TOOL_DIR="$REPO_ROOT/tools/gs-symbol-store"
CORE_ELF="$TOOL_DIR/gs_symbol_store_core.elf"
STORE_SH="$TOOL_DIR/gs-symbol-store.sh"
MYVPN="$REPO_ROOT/apps/pure-gs/myvpn/main.gs"

TMPDIR_T="$(mktemp -d "${TMPDIR:-/tmp}/gs-symbol-store-test.XXXXXX")"
trap 'rm -rf "$TMPDIR_T"' EXIT HUP INT TERM

# 0. Verify thin launcher hygiene + zero-libc core ELF64
_fhit=0; _t=$(printf '\t'); while IFS= read -r _fl || [ -n "$_fl" ]; do _ft="${_fl#${_fl%%[![:space:]]*}}"; case "$_ft" in \#*) continue ;; esac; set -f; _oifs="$IFS"; IFS=$(printf ' \t;|()&`"'); for _fw in $_fl; do case "$_fw" in node|python|python3|awk|sed|grep|perl|ruby) _fhit=1; break ;; esac; done; IFS="$_oifs"; set +f; [ "$_fhit" -eq 1 ] && break; done < "$STORE_SH"
if [ "$_fhit" -eq 1 ]; then
  echo "FAIL: disallowed tool in thin launcher $STORE_SH" >&2
  exit 1
fi
[ -x "$CORE_ELF" ] || { echo "FAIL: missing executable $CORE_ELF" >&2; exit 1; }
OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "FAIL: missing oracle $OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
_i="$(readelf -lW "$CORE_ELF" 2>/dev/null | grep -c 'INTERP' || true)"
_d="$(readelf -SW "$CORE_ELF" 2>/dev/null | grep -c 'DYNAMIC' || true)"
_n="$(readelf -dW "$CORE_ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
_res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
set -- $_res
if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
  echo "FAIL: zero-libc oracle rejected $CORE_ELF (rc=${1:-?} ok=${2:-?})" >&2
  exit 1
fi

# 1. gs-query smoke on real apps/pure-gs/myvpn/main.gs
Q_STATS="$("$GS_CLI" query "$MYVPN" mvpn_v326_pick --stats)"
case "$Q_STATS" in
  "GS_QUERY=PASS "*"savings_pct="*) ;;
  *) echo "FAIL: unexpected gs-query stats: $Q_STATS" >&2; exit 1 ;;
esac
echo "$Q_STATS"

# 2. gs-query dep signature extraction on mvpn_v326_rm_disp
Q_FULL="$("$GS_CLI" query "$MYVPN" mvpn_v326_rm_disp)"
case "$Q_FULL" in
  *"// DEPS_SIGNATURES"*"fn mvpn_v326_rm_hi("*"// TARGET_START"*"fn mvpn_v326_rm_disp("*"// TARGET_END"*) ;;
  *) echo "FAIL: gs-query missing expected dep signature or markers" >&2; exit 1 ;;
esac

# 3. gs-query on tender/main.gs
TENDER="$REPO_ROOT/apps/pure-gs/tender/main.gs"
Q_TENDER="$("$GS_CLI" query "$TENDER" ts_r4_tail3 --stats)"
case "$Q_TENDER" in
  "GS_QUERY=PASS "*"savings_pct="*) ;;
  *) echo "FAIL: unexpected tender stats: $Q_TENDER" >&2; exit 1 ;;
esac
echo "$Q_TENDER"

# 4. gs-patch round-trip on temp copy of myvpn/main.gs (must be bit-exact SHA-256)
WORK="$TMPDIR_T/myvpn_copy.gs"
REPL="$TMPDIR_T/repl.gs"
cp "$MYVPN" "$WORK"
SHA_ORIG="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK")"

"$GS_CLI" query "$WORK" mvpn_v326_transport --raw > "$REPL"

# 4a. Dry-run must not mutate file
DRY_OUT="$("$GS_CLI" patch "$WORK" mvpn_v326_transport "$REPL" --dry-run)"
case "$DRY_OUT" in
  "GS_PATCH=DRY_RUN "*) ;;
  *) echo "FAIL: unexpected dry-run output: $DRY_OUT" >&2; exit 1 ;;
esac

# 4b. Identity round-trip must produce identical SHA-256
RT_OUT="$("$GS_CLI" patch "$WORK" mvpn_v326_transport "$REPL")"
SHA_RT="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK")"
[ "$SHA_ORIG" = "$SHA_RT" ] || { echo "FAIL: round-trip SHA mismatch $SHA_ORIG != $SHA_RT" >&2; exit 1; }
echo "$RT_OUT"

# 4c. Real mutation + --backup + stdin '-' patch
{ while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *200*) printf '%s\n' "250" ;; *) printf '%s\n' "$_l" ;; esac; done; } < "$REPL" > "$TMPDIR_T/repl_mod.gs"
"$GS_CLI" patch "$WORK" mvpn_v326_transport - --backup < "$TMPDIR_T/repl_mod.gs" >/dev/null
[ -f "${WORK}.bak" ] || { echo "FAIL: --backup did not create ${WORK}.bak" >&2; exit 1; }
SHA_MOD="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK")"
[ "$SHA_MOD" != "$SHA_ORIG" ] || { echo "FAIL: mutation did not change SHA" >&2; exit 1; }

# Restore original via gs-patch and confirm exact SHA-256 recovery
"$GS_CLI" patch "$WORK" mvpn_v326_transport "$REPL" >/dev/null
SHA_RESTORED="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK")"
[ "$SHA_RESTORED" = "$SHA_ORIG" ] || { echo "FAIL: restore SHA mismatch $SHA_RESTORED != $SHA_ORIG" >&2; exit 1; }

# 5. Cross-file dependency graph, reverse deps & transitive invalidation
XDIR="$TMPDIR_T/xdir"
mkdir -p "$XDIR"
cat > "$XDIR/base.gs" << 'GS'
fn base_leaf(x:int) -> int =
  x + 1;
GS
cat > "$XDIR/mid.gs" << 'GS'
fn mid_wrap(x:int) -> int =
  base_leaf(x) * 2;
GS
cat > "$XDIR/top.gs" << 'GS'
fn top_entry(x:int) -> int =
  mid_wrap(x) + 10;
GS

# Forward and reverse deps on single file
F_DEPS="$("$STORE_SH" deps "$MYVPN" mvpn_v326_rm_disp --json)"
case "$F_DEPS" in
  *'"mvpn_v326_rm_hi"'*'"zero_libc":true'*) ;;
  *) echo "FAIL: forward deps unexpected: $F_DEPS" >&2; exit 1 ;;
esac
R_DEPS="$("$STORE_SH" deps "$MYVPN" mvpn_v326_rm_hi --reverse --json)"
case "$R_DEPS" in
  *'"mvpn_v326_rm_disp"'*'"zero_libc":true'*) ;;
  *) echo "FAIL: reverse deps unexpected: $R_DEPS" >&2; exit 1 ;;
esac

# Cross-file graph
GRAPH_OUT="$("$STORE_SH" graph "$XDIR" --json)"
case "$GRAPH_OUT" in
  *'"files":3'*'"symbols":3'*'"from":"mid_wrap"'*'"to":"base_leaf"'*'"from":"top_entry"'*'"to":"mid_wrap"'*) ;;
  *) echo "FAIL: cross-file graph unexpected: $GRAPH_OUT" >&2; exit 1 ;;
esac

# Transitive cross-file invalidation
INV_OUT="$("$STORE_SH" invalidate "$XDIR" base_leaf --json)"
case "$INV_OUT" in
  *'"invalidated_count":3'*'"symbol":"base_leaf"'*'"symbol":"mid_wrap"'*'"symbol":"top_entry"'*) ;;
  *) echo "FAIL: invalidate output unexpected: $INV_OUT" >&2; exit 1 ;;
esac

# 5b. Negative --expect-sha256 & --expect-file-sha256 mismatch (must exit 3, file untouched)
_lq="$("$STORE_SH" query "$XDIR/base.gs" base_leaf --sha256)"; _tab=$(printf '\t'); LEAF_SHA=${_lq%%$_tab*}
BASE_FILE_SHA_ORIG="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$XDIR/base.gs")"
LEAF_REPL="$TMPDIR_T/leaf_repl.gs"
printf 'fn base_leaf(x:int) -> int =\n  x + 2;\n' > "$LEAF_REPL"

set +e
"$STORE_SH" patch "$XDIR/base.gs" base_leaf "$LEAF_REPL" --expect-sha256 "0000000000000000000000000000000000000000000000000000000000000000" >/dev/null 2>&1
RC_BAD_SYM=$?
"$STORE_SH" patch "$XDIR/base.gs" base_leaf "$LEAF_REPL" --expect-file-sha256 "1111111111111111111111111111111111111111111111111111111111111111" >/dev/null 2>&1
RC_BAD_FILE=$?
set -e
[ "$RC_BAD_SYM" -eq 3 ] || { echo "FAIL: bad expect-sha256 rc=$RC_BAD_SYM (expected 3)" >&2; exit 1; }
[ "$RC_BAD_FILE" -eq 3 ] || { echo "FAIL: bad expect-file-sha256 rc=$RC_BAD_FILE (expected 3)" >&2; exit 1; }
BASE_FILE_SHA_AFTER="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$XDIR/base.gs")"
[ "$BASE_FILE_SHA_ORIG" = "$BASE_FILE_SHA_AFTER" ] || { echo "FAIL: rejected patch modified base.gs" >&2; exit 1; }

# 5c. Positive transactional patch with --expect-sha256 + --invalidate-dir
INV_PATCH="$("$STORE_SH" patch "$XDIR/base.gs" base_leaf "$LEAF_REPL" --expect-sha256 "$LEAF_SHA" --expect-file-sha256 "$BASE_FILE_SHA_ORIG" --invalidate-dir "$XDIR")"
case "$INV_PATCH" in
  *"GS_PATCH=PASS"*"invalidated_symbols=3"*) ;;
  *) echo "FAIL: patch --invalidate-dir unexpected: $INV_PATCH" >&2; exit 1 ;;
esac

# 6. Negative tests
if "$GS_CLI" query "$WORK" nonexistent_symbol_xyz >/dev/null 2>&1; then
  echo "FAIL: gs-query accepted nonexistent symbol" >&2
  exit 1
fi
printf 'fn mvpn_v326_transport(d:int) -> int = d\n' > "$TMPDIR_T/bad_repl.gs"
if "$GS_CLI" patch "$WORK" mvpn_v326_transport "$TMPDIR_T/bad_repl.gs" >/dev/null 2>&1; then
  echo "FAIL: gs-patch accepted unterminated replacement" >&2
  exit 1
fi

CORE_BYTES="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$CORE_ELF")"
echo "GS_SYMBOL_STORE_SMOKE=PASS core_elf_bytes=$CORE_BYTES query=OK deps=OK graph=OK invalidate=OK roundtrip_sha=EXACT mutation=OK backup=OK restore_sha=EXACT neg=4/4 zero_libc=1"

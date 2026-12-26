#!/bin/sh
# Pure-POSIX smoke test for GS-SYMBOL-SEMANTIC-STORE-V1 (Shift #3).
# Verifies: zero_libc=1, det=1 rebuild, SHA256SUMS, index, query (--json/--sha256),
# positive patch --expect-sha256, negative patch with wrong hash -> reject & file untouched.
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
TOOL_DIR="$REPO_ROOT/tools/gs-symbol-store"
KERNEL_SRC="$TOOL_DIR/symbol_store_kernel.gs"
KERNEL_ELF="$TOOL_DIR/gs_symbol_store_kernel.elf"
STORE="$TOOL_DIR/gs-symbol-store.sh"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
TMPDIR_SS="$(mktemp -d "/tmp/gs-symbol-store-smoke.XXXXXX")"
trap 'rm -rf "$TMPDIR_SS"' EXIT HUP INT TERM

[ -f "$KERNEL_SRC" ] || { echo "GS_SYMBOL_STORE=FAIL (missing $KERNEL_SRC)" >&2; exit 1; }
[ -x "$KERNEL_ELF" ] || { echo "GS_SYMBOL_STORE=FAIL (missing executable $KERNEL_ELF)" >&2; exit 1; }
[ -x "$STORE" ] || { echo "GS_SYMBOL_STORE=FAIL (missing executable $STORE)" >&2; exit 1; }

# 1. Zero-libc check via pure-GS oracle
OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_SYMBOL_STORE=FAIL (missing oracle $OPS_ORACLE)" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
_i="$(readelf -lW "$KERNEL_ELF" 2>/dev/null | grep -c 'INTERP' || true)"
_d="$(readelf -SW "$KERNEL_ELF" 2>/dev/null | grep -c 'DYNAMIC' || true)"
_n="$(readelf -dW "$KERNEL_ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
_res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
set -- $_res
if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
  echo "GS_SYMBOL_STORE=FAIL (zero-libc oracle rejected $KERNEL_ELF rc=${1:-?} ok=${2:-?})" >&2
  exit 1
fi

# 2. Deterministic rebuild check
REBUILT="$TMPDIR_SS/kernel_rebuild.elf"
sh "$COMPILER" "$KERNEL_SRC" "$REBUILT" --ordinal 0 --regions 1 --scalars 0 --geo 32,0,0 --scalar-result >/dev/null
h1="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$KERNEL_ELF")"
h2="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$REBUILT")"
[ "$h1" = "$h2" ] || { echo "GS_SYMBOL_STORE=FAIL (nondeterministic kernel $h1 != $h2)" >&2; exit 1; }
ELF_BYTES="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$KERNEL_ELF")"

# 3. SHA256SUMS verification (zero-libc ABI v2 verifier)
"$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sums "$TOOL_DIR" >/dev/null

# 4. Disallowed runtime check on hot-path script
_has_disallowed=0
while IFS= read -r _ln; do
  case "$_ln" in
    \#*|" "[[:space:]]*\#*|\	*\#*) continue ;;
  esac
  _s="${_ln#"${_ln%%[![:space:]]*}"}"
  case "$_s" in
    \#*|"") continue ;;
  esac
  case " $_s " in
    *[![:alnum:]_]node[![:alnum:]_]*|*[![:alnum:]_]python[![:alnum:]_]*|*[![:alnum:]_]python3[![:alnum:]_]*|*[![:alnum:]_]awk[![:alnum:]_]*|*[![:alnum:]_]perl[![:alnum:]_]*|*[![:alnum:]_]ruby[![:alnum:]_]*)
      _has_disallowed=1
      break
      ;;
  esac
done < "$STORE"
if [ "$_has_disallowed" -eq 1 ]; then
  echo "GS_SYMBOL_STORE=FAIL (disallowed runtime reference in $STORE)" >&2
  exit 1
fi

# 5. Prepare fixture .gs file
SAMPLE="$TMPDIR_SS/sample.gs"
cat > "$SAMPLE" << 'GS'
fn alpha(x:int) -> int =
  x + 1;

fn beta(x:int, y:int) -> int =
  alpha(x) + y;
GS

# 6. Index test
IDX="$TMPDIR_SS/index.tsv"
"$STORE" index "$SAMPLE" --out "$IDX" >/dev/null
_idx_txt="$(cat "$IDX")"
_t="$(printf '\t')"
case "$_idx_txt" in
  *"${_t}alpha${_t}"*) ;;
  *) echo "GS_SYMBOL_STORE=FAIL (missing alpha in index)" >&2; exit 1 ;;
esac
case "$_idx_txt" in
  *"${_t}beta${_t}"*) ;;
  *) echo "GS_SYMBOL_STORE=FAIL (missing beta in index)" >&2; exit 1 ;;
esac

# 7. Query tests (via scripts/gs entrypoint)
Q_JSON="$("$REPO_ROOT/scripts/gs" query "$SAMPLE" alpha --json)"
case "$Q_JSON" in
  *'"ok":true'*'"symbol":"alpha"'*'"zero_libc":true'*) ;;
  *) echo "GS_SYMBOL_STORE=FAIL (bad query --json: $Q_JSON)" >&2; exit 1 ;;
esac
_aq="$("$REPO_ROOT/scripts/gs" query "$SAMPLE" alpha --sha256)"; _tab=$(printf '\t'); ALPHA_SHA=${_aq%%$_tab*}
[ "${#ALPHA_SHA}" -eq 64 ] || { echo "GS_SYMBOL_STORE=FAIL (bad sha256 length: $ALPHA_SHA)" >&2; exit 1; }

# 8. Negative patch test: wrong expected hash MUST be rejected and leave file untouched
BEFORE_FILE_SHA="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$SAMPLE")"
BAD_REPL="$TMPDIR_SS/bad.gs"
printf 'fn alpha(x:int) -> int =\n  x + 99;\n' > "$BAD_REPL"
if "$REPO_ROOT/scripts/gs" patch "$SAMPLE" alpha "$BAD_REPL" --expect-sha256 "0000000000000000000000000000000000000000000000000000000000000000" >/dev/null 2>&1; then
  echo "GS_SYMBOL_STORE=FAIL (negative patch with bad hash unexpectedly succeeded)" >&2
  exit 1
fi
AFTER_NEG_FILE_SHA="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$SAMPLE")"
[ "$BEFORE_FILE_SHA" = "$AFTER_NEG_FILE_SHA" ] || { echo "GS_SYMBOL_STORE=FAIL (negative patch modified file)" >&2; exit 1; }

# 9. Positive patch test: matching expected hash MUST succeed and update symbol sha256
GOOD_REPL="$TMPDIR_SS/good.gs"
printf 'fn alpha(x:int) -> int =\n  x + 2;\n' > "$GOOD_REPL"
P_OUT="$("$REPO_ROOT/scripts/gs" patch "$SAMPLE" alpha "$GOOD_REPL" --expect-sha256 "$ALPHA_SHA")"
case "$P_OUT" in
  *"GS_PATCH=PASS"*) ;;
  *) echo "GS_SYMBOL_STORE=FAIL (positive patch output unexpected: $P_OUT)" >&2; exit 1 ;;
esac
_sample_after="$(cat "$SAMPLE")"
case "$_sample_after" in
  *"x + 2;"*) ;;
  *) echo "GS_SYMBOL_STORE=FAIL (positive patch did not apply)" >&2; exit 1 ;;
esac
case "$_sample_after" in
  *"fn beta"*) ;;
  *) echo "GS_SYMBOL_STORE=FAIL (neighbor symbol lost)" >&2; exit 1 ;;
esac

echo "GS_SYMBOL_STORE=PASS zero_libc=1 det=1 elf_bytes=$ELF_BYTES"

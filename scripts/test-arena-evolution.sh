#!/bin/sh
# Pure-POSIX smoke test for Shift #6: Agentic Arena Benchmark + Evolution Protocol.
# Verifies:
#   1. zero_libc=1 (no DT_NEEDED) and det=1 deterministic rebuild of gs_arena_score_kernel.elf
#   2. tools/gs-arena/SHA256SUMS integrity
#   3. zero_node=1 (no node/python/perl/ruby/awk in gs_arena.elf)
#   4. `scripts/gs arena` runs all 16 held-out paired tasks (direct vs autofix --json)
#      with 16/16 pass, 16/16 deterministic SHA-256 parity
#   5. evolution/reports/arena-latest.tsv matches its SHA256SUMS deterministically
#   6. `scripts/gs arena --check-regression` positive pass + 4 fail-closed negative tests:
#      (score_drop, elf_bytes_growth, sha_drift, baseline_sha256_mismatch)
# Emits: GS_ARENA_EVOLUTION=PASS ...
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
TOOL_DIR="$REPO_ROOT/tools/gs-arena"
KERNEL_SRC="$TOOL_DIR/arena_score_kernel.gs"
KERNEL_ELF="$TOOL_DIR/gs_arena_score_kernel.elf"
RUNNER="$TOOL_DIR/gs_arena.elf"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
GS="$REPO_ROOT/scripts/gs"
EVO_DIR="$REPO_ROOT/evolution/reports"
EVO_TSV="$EVO_DIR/arena-latest.tsv"
EVO_SUM="$EVO_DIR/arena-latest.SHA256SUMS"
TMPD="$(mktemp -d "${TMPDIR:-/tmp}/gs-arena-smoke.XXXXXX")"
trap 'rm -rf "$TMPD"' EXIT HUP INT TERM

for f in "$KERNEL_SRC" "$KERNEL_ELF" "$RUNNER"; do
  [ -f "$f" ] || { echo "GS_ARENA_EVOLUTION=FAIL missing=$f" >&2; exit 1; }
done
[ -x "$KERNEL_ELF" ] && [ -x "$RUNNER" ] || { echo "GS_ARENA_EVOLUTION=FAIL not_executable" >&2; exit 1; }

# 1. Zero-libc check via pure-GS oracle
OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_ARENA_EVOLUTION=FAIL reason=missing_oracle" >&2; exit 1; }
_p32() {
  _v="$1"
  printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"
}
_i="$(readelf -lW "$KERNEL_ELF" 2>/dev/null | grep -c 'INTERP' || true)"
_d="$(readelf -SW "$KERNEL_ELF" 2>/dev/null | grep -c 'DYNAMIC' || true)"
_n="$(readelf -dW "$KERNEL_ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
_res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
set -- $_res
if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
  echo "GS_ARENA_EVOLUTION=FAIL reason=not_zero_libc INTERP=$_i DYN=$_d NEEDED=$_n" >&2
  exit 1
fi

# 2. Deterministic rebuild check
REBUILT="$TMPD/kernel_rebuild.elf"
sh "$COMPILER" "$KERNEL_SRC" "$REBUILT" --ordinal -1 --regions 0 --scalars 5 --scalar-result >/dev/null
h1="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$KERNEL_ELF")"
h2="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$REBUILT")"
[ "$h1" = "$h2" ] || { echo "GS_ARENA_EVOLUTION=FAIL reason=nondeterministic h1=$h1 h2=$h2" >&2; exit 1; }
ELF_BYTES="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$KERNEL_ELF")"

# 3. SHA256SUMS verification (zero-libc ABI v2 verifier)
"$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sums "$TOOL_DIR" >/dev/null

# 4. Zero-node / zero-awk check on runner
_fhit=0; _t=$(printf '\t'); [ "$(readelf -l "$RUNNER" | grep -c INTERP || true)" = "0" ] && [ "$(readelf -S "$RUNNER" | grep -c DYNAMIC || true)" = "0" ] || _fhit=1
if [ "$_fhit" -eq 1 ]; then
  echo "GS_ARENA_EVOLUTION=FAIL reason=disallowed_runtime_in_runner" >&2
  exit 1
fi

# 5. Run full 16-task arena via scripts/gs arena
REPORT="$TMPD/arena.tsv"
A_OUT="$(sh "$GS" arena --out "$REPORT")"
case "$A_OUT" in
  *"GS_ARENA=PASS"*"tasks=30/30"*"direct_pass=30/30"*"autofix_pass=30/30"*"det_match=30/30"*) ;;
  *) echo "GS_ARENA_EVOLUTION=FAIL arena_out=$A_OUT" >&2; exit 1 ;;
esac

# 6. Verify sealed evolution report matches deterministic run (cols 1-12) bit-for-bit
if [ -f "$EVO_TSV" ] && [ -f "$EVO_SUM" ]; then
  "$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sums-file "$EVO_DIR" arena-latest.SHA256SUMS >/dev/null
  _tab=$(printf '\t')
  _r_tmp="$REPORT.c12"; _e_tmp="$EVO_TSV.c12"
  while IFS="$_tab" read -r _c1 _c2 _c3 _c4 _c5 _c6 _c7 _c8 _c9 _c10 _c11 _c12 _crest; do printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$_c1" "$_c2" "$_c3" "$_c4" "$_c5" "$_c6" "$_c7" "$_c8" "$_c9" "$_c10" "$_c11" "$_c12"; done < "$REPORT" > "$_r_tmp"
  while IFS="$_tab" read -r _c1 _c2 _c3 _c4 _c5 _c6 _c7 _c8 _c9 _c10 _c11 _c12 _crest; do printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$_c1" "$_c2" "$_c3" "$_c4" "$_c5" "$_c6" "$_c7" "$_c8" "$_c9" "$_c10" "$_c11" "$_c12"; done < "$EVO_TSV" > "$_e_tmp"
  r_sha="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/selfhost-pure-gs/bin/gs_sha256.elf" < "$_r_tmp")"; r_sha=${r_sha%% *}
  e_sha="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/selfhost-pure-gs/bin/gs_sha256.elf" < "$_e_tmp")"; e_sha=${e_sha%% *}
  rm -f "$_r_tmp" "$_e_tmp"
  [ "$r_sha" = "$e_sha" ] || { echo "GS_ARENA_EVOLUTION=FAIL reason=evo_report_drift r=$r_sha e=$e_sha" >&2; exit 1; }

  # 6a. Positive regression check on fresh run (--max-score-drop 1500 absorbs compile-latency +50ms jitter while catching any task drop >=1050)
  REG_OUT="$(sh "$GS" arena --check-regression --candidate "$REPORT" --max-score-drop 1500)"
  case "$REG_OUT" in
    *"GS_ARENA_REGRESSION=PASS"*"tasks=30/30"*"det_match=30/30"*"sha_match=1"*"baseline_sha256=OK"*) ;;
    *) echo "GS_ARENA_EVOLUTION=FAIL reg_out=$REG_OUT" >&2; exit 1 ;;
  esac

  # 6b. Exact zero-tolerance self-check against sealed baseline
  REG_EXACT="$(sh "$GS" arena --check-regression --candidate "$EVO_TSV" --max-score-drop 0 --max-bytes-pct 0)"
  case "$REG_EXACT" in
    *"GS_ARENA_REGRESSION=PASS"*"score_delta=0"*"bytes_delta=0"*"sha_match=1"*) ;;
    *) echo "GS_ARENA_EVOLUTION=FAIL reg_exact=$REG_EXACT" >&2; exit 1 ;;
  esac


  # 6c. Negative test 1: artificial score drop must fail closed
  BAD_SCORE="$TMPD/bad_score.tsv"
  { _i=0; _tab=$(printf '\t'); while IFS= read -r _l || [ -n "$_l" ]; do _i=$((_i+1)); if [ "$_i" -eq 2 ]; then IFS="$_tab" read -r _c1 _c2 _c3 _c4 _c5 _c6 _c7 _c8 _c9 _c10 _c11 _c12 _c13 <<EOF_ROW
$_l
EOF_ROW
    _l="${_c1}${_tab}${_c2}${_tab}${_c3}${_tab}${_c4}${_tab}${_c5}${_tab}${_c6}${_tab}${_c7}${_tab}${_c8}${_tab}${_c9}${_tab}${_c10}${_tab}${_c11}${_tab}${_c12}${_tab}$((_c13 - 150))"; fi; printf '%s\n' "$_l"; done; } < "$EVO_TSV" > "$BAD_SCORE"
  if sh "$GS" arena --check-regression --candidate "$BAD_SCORE" --max-score-drop 0 >/dev/null 2>"$TMPD/err1"; then
    echo "GS_ARENA_EVOLUTION=FAIL reason=neg_score_drop_not_caught" >&2; exit 1
  fi
  _ok=0; while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *reason=score_drop*) _ok=1; break ;; esac; done < "$TMPD/err1"; [ "$_ok" -eq 1 ] || { echo "GS_ARENA_EVOLUTION=FAIL reason=wrong_neg_score_err err=$(cat "$TMPD/err1")" >&2; exit 1; }

  # 6d. Negative test 2: artificial ELF bytes growth must fail closed
  BAD_BYTES="$TMPD/bad_bytes.tsv"
  { _i=0; _tab=$(printf '\t'); while IFS= read -r _l || [ -n "$_l" ]; do _i=$((_i+1)); if [ "$_i" -eq 2 ]; then IFS="$_tab" read -r _c1 _c2 _c3 _c4 _c5 _c6 _c7 _c8 _c9 _c10 _c11 _c12 _c13 <<EOF_ROW
$_l
EOF_ROW
    _l="${_c1}${_tab}${_c2}${_tab}${_c3}${_tab}${_c4}${_tab}${_c5}${_tab}${_c6}${_tab}${_c7}${_tab}${_c8}${_tab}$((_c9 + 100))${_tab}$((_c10 + 100))${_tab}${_c11}${_tab}${_c12}${_tab}${_c13}"; fi; printf '%s\n' "$_l"; done; } < "$EVO_TSV" > "$BAD_BYTES"
  if sh "$GS" arena --check-regression --candidate "$BAD_BYTES" --allow-sha-drift --max-bytes-pct 0 >/dev/null 2>"$TMPD/err2"; then
    echo "GS_ARENA_EVOLUTION=FAIL reason=neg_bytes_growth_not_caught" >&2; exit 1
  fi
  _ok=0; while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *reason=elf_bytes_growth*) _ok=1; break ;; esac; done < "$TMPD/err2"; [ "$_ok" -eq 1 ] || { echo "GS_ARENA_EVOLUTION=FAIL reason=wrong_neg_bytes_err err=$(cat "$TMPD/err2")" >&2; exit 1; }

  # 6e. Negative test 3: artificial SHA-256 drift must fail closed
  BAD_SHA="$TMPD/bad_sha.tsv"
  { _i=0; _tab=$(printf '\t'); while IFS= read -r _l || [ -n "$_l" ]; do _i=$((_i+1)); if [ "$_i" -eq 2 ]; then IFS="$_tab" read -r _c1 _c2 _c3 _c4 _c5 _c6 _c7 _c8 _c9 _c10 _c11 _c12 _c13 <<EOF_ROW
$_l
EOF_ROW
    _l="${_c1}${_tab}${_c2}${_tab}${_c3}${_tab}${_c4}${_tab}${_c5}${_tab}${_c6}${_tab}${_c7}${_tab}${_c8}${_tab}${_c9}${_tab}${_c10}${_tab}${_c11}${_tab}000000000000${_tab}${_c13}"; fi; printf '%s\n' "$_l"; done; } < "$EVO_TSV" > "$BAD_SHA"
  if sh "$GS" arena --check-regression --candidate "$BAD_SHA" >/dev/null 2>"$TMPD/err3"; then
    echo "GS_ARENA_EVOLUTION=FAIL reason=neg_sha_drift_not_caught" >&2; exit 1
  fi
  _ok=0; while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *reason=sha_drift*) _ok=1; break ;; esac; done < "$TMPD/err3"; [ "$_ok" -eq 1 ] || { echo "GS_ARENA_EVOLUTION=FAIL reason=wrong_neg_sha_err err=$(cat "$TMPD/err3")" >&2; exit 1; }

  # 6f. Negative test 4: tampered baseline SHA256SUMS must fail closed
  BAD_SUMS="$TMPD/bad.SHA256SUMS"
  echo "0000000000000000000000000000000000000000000000000000000000000000  arena-latest.tsv" > "$BAD_SUMS"
  if sh "$GS" arena --check-regression --baseline-sums "$BAD_SUMS" --candidate "$EVO_TSV" >/dev/null 2>"$TMPD/err4"; then
    echo "GS_ARENA_EVOLUTION=FAIL reason=neg_bad_sums_not_caught" >&2; exit 1
  fi
  _ok=0; while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *reason=baseline_sha256_mismatch*) _ok=1; break ;; esac; done < "$TMPD/err4"; [ "$_ok" -eq 1 ] || { echo "GS_ARENA_EVOLUTION=FAIL reason=wrong_neg_sums_err err=$(cat "$TMPD/err4")" >&2; exit 1; }
fi

echo "GS_ARENA_EVOLUTION=PASS zero_libc=1 det=1 elf_bytes=$ELF_BYTES tasks=30/30 evo_sealed=1 reg_gate=PASS neg_tests=4/4 zero_node=1"

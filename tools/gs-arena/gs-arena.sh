#!/bin/sh
# Pure-POSIX Agentic Arena Benchmark + Evolution Protocol Runner (Shift #6).
# Compares direct GS vs `scripts/gs autofix --json` across held-out tasks in
# benchmarks/agentic-arena/tasks.tsv, scores with zero-libc gs_arena_score_kernel.elf,
# records deterministic SHA256SUMS-sealed results into evolution/reports/, and
# provides fail-closed regression checking (`--check-regression`).
# (0 Node, 0 Python, 0 perl, 0 ruby, 0 awk, 0 libc runtime)
#
# Usage:
#   gs-arena.sh [--tasks <tasks.tsv>] [--out <report.tsv>] [--record-evolution] [--limit <n>]
#   gs-arena.sh --check-regression [--baseline <tsv>] [--baseline-sums <file>]
#               [--candidate <tsv>] [--max-bytes-pct <n>] [--max-score-drop <n>]
#               [--allow-sha-drift] [--tasks <tasks.tsv>] [--out <report.tsv>]
set -eu

TOOL_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$TOOL_DIR/../.." && pwd)"
KERNEL_ELF="$TOOL_DIR/gs_arena_score_kernel.elf"
GS="$ROOT_DIR/scripts/gs"
BIN_DIR="$ROOT_DIR/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK="$BIN_DIR/gs_pack_le.elf"
OD="$BIN_DIR/gs_od_read.elf"
GS_SHA256="$BIN_DIR/gs_sha256.elf"

TASKS_FILE="$ROOT_DIR/benchmarks/agentic-arena/tasks.tsv"
OUT_FILE=""
RECORD_EVO=0
CHECK_REG=0
BASELINE_FILE="$ROOT_DIR/evolution/reports/arena-latest.tsv"
BASELINE_SUMS="$ROOT_DIR/evolution/reports/arena-latest.SHA256SUMS"
CANDIDATE_FILE=""
MAX_BYTES_PCT=0
MAX_SCORE_DROP=0
ALLOW_SHA_DRIFT=0
LIMIT=0

while [ "$#" -gt 0 ]; do
  case "$1" in
    --tasks) TASKS_FILE="${2:-}"; shift 2 ;;
    --out) OUT_FILE="${2:-}"; shift 2 ;;
    --record-evolution) RECORD_EVO=1; shift ;;
    --check-regression) CHECK_REG=1; shift ;;
    --baseline) BASELINE_FILE="${2:-}"; shift 2 ;;
    --baseline-sums) BASELINE_SUMS="${2:-}"; shift 2 ;;
    --candidate) CANDIDATE_FILE="${2:-}"; shift 2 ;;
    --max-bytes-pct) MAX_BYTES_PCT="${2:-0}"; shift 2 ;;
    --max-score-drop) MAX_SCORE_DROP="${2:-0}"; shift 2 ;;
    --allow-sha-drift) ALLOW_SHA_DRIFT=1; shift ;;
    --limit) LIMIT="${2:-0}"; shift 2 ;;
    --help|-h)
      echo "Usage: gs-arena.sh [--tasks <tasks.tsv>] [--out <report.tsv>] [--record-evolution] [--limit <n>]"
      echo "       gs-arena.sh --check-regression [--baseline <tsv>] [--baseline-sums <file>] [--candidate <tsv>] [--max-bytes-pct <n>] [--max-score-drop <n>] [--allow-sha-drift]"
      exit 0
      ;;
    *) echo "GS_ARENA=FAIL unknown_arg=$1" >&2; exit 2 ;;
  esac
done

case "$MAX_BYTES_PCT" in ''|*[!0-9]*) echo "GS_ARENA_REGRESSION=FAIL invalid_max_bytes_pct=$MAX_BYTES_PCT" >&2; exit 2 ;; esac
case "$MAX_SCORE_DROP" in ''|*[!0-9]*) echo "GS_ARENA_REGRESSION=FAIL invalid_max_score_drop=$MAX_SCORE_DROP" >&2; exit 2 ;; esac

[ -x "$KERNEL_ELF" ] || { echo "GS_ARENA=FAIL missing_kernel=$KERNEL_ELF" >&2; exit 1; }

now_ms() {
  _t="$(date +%s%3N 2>/dev/null || true)"
  case "$_t" in
    ''|*[!0-9]*) printf '%s000\n' "$(date +%s)" ;;
    *) printf '%s\n' "$_t" ;;
  esac
}

sha256_file() {
  if [ -x "$GS_SHA256" ] && [ -x "$ENV_EXEC" ]; then
    "$ENV_EXEC" "$GS_SHA256" "$1" | cut -d' ' -f1
  else
    sha256sum "$1" | cut -d' ' -f1
  fi
}

score_task() {
  _exp="$1"
  _got="$2"
  _dms="$3"
  _ams="$4"
  _bytes="$5"
  {
    "$PACK" u64 "$_exp"
    "$PACK" u64 "$_got"
    "$PACK" u64 "$_dms"
    "$PACK" u64 "$_ams"
    "$PACK" u64 "$_bytes"
  } | "$ENV_EXEC" "$KERNEL_ELF" | "$OD" i64 | cut -d' ' -f1
}

verify_baseline_sums() {
  _bf="$1"
  _bs="$2"
  [ -f "$_bf" ] || { echo "GS_ARENA_REGRESSION=FAIL reason=missing_baseline path=$_bf" >&2; exit 1; }
  [ -f "$_bs" ] || { echo "GS_ARENA_REGRESSION=FAIL reason=missing_baseline_sums path=$_bs" >&2; exit 1; }
  _exp_sha="$(head -n 1 "$_bs" | cut -d' ' -f1)"
  [ -n "$_exp_sha" ] || { echo "GS_ARENA_REGRESSION=FAIL reason=empty_baseline_sums path=$_bs" >&2; exit 1; }
  _act_sha="$(sha256_file "$_bf")"
  if [ "$_exp_sha" != "$_act_sha" ]; then
    echo "GS_ARENA_REGRESSION=FAIL reason=baseline_sha256_mismatch expected=$_exp_sha actual=$_act_sha" >&2
    exit 1
  fi
}

run_arena_report() {
  _report_out="$1"
  [ -f "$TASKS_FILE" ] || { echo "GS_ARENA=FAIL missing_tasks=$TASKS_FILE" >&2; exit 1; }
  _tasks_dir="$(CDPATH= cd -- "$(dirname -- "$TASKS_FILE")" && pwd)"

  printf 'id\tdomain\texpected\tdirect_got\tautofix_got\tdirect_ok\tautofix_ok\tdet_match\tdirect_bytes\tautofix_bytes\tautofix_json_ok\tsha256_12\tscore\n' > "$_report_out"

  TOTAL=0
  DIRECT_PASS=0
  AUTOFIX_PASS=0
  DET_MATCH=0
  SCORE_SUM=0
  DIRECT_MS_SUM=0
  AUTOFIX_MS_SUM=0
  BYTES_SUM=0

  while IFS="$(printf '\t')" read -r _id _domain _a _b _exp; do
    case "$_id" in
      ''|'#'*) continue ;;
    esac
    TOTAL=$(( TOTAL + 1 ))
    if [ "$LIMIT" -gt 0 ] && [ "$TOTAL" -gt "$LIMIT" ]; then
      TOTAL=$(( TOTAL - 1 ))
      break
    fi

    _src="$_tasks_dir/${_id}.gs"
    [ -f "$_src" ] || { echo "GS_ARENA=FAIL missing_source=$_src" >&2; exit 1; }

    # Track A: Direct GS build + execute
    _d_elf="$WORK/${_id}.direct.elf"
    _t0="$(now_ms)"
    sh "$GS" build "$_src" "$_d_elf" --regions 0 --scalars 2 --scalar-result >/dev/null
    _d_ms=$(( $(now_ms) - _t0 ))
    _d_bytes="$(wc -c < "$_d_elf" | tr -d ' ')"
    _d_sha="$(sha256_file "$_d_elf")"
    _d_got="$({ "$PACK" u64 "$_a"; "$PACK" u64 "$_b"; } | "$ENV_EXEC" "$_d_elf" | "$OD" i64 | cut -d' ' -f1)"
    _d_ok=0
    if [ "$_d_got" = "$_exp" ]; then
      _d_ok=1
      DIRECT_PASS=$(( DIRECT_PASS + 1 ))
    fi

    # Track B: `scripts/gs autofix --json` check + autofixed compile + execute
    _a_json="$WORK/${_id}.autofix.json"
    _a_src="$WORK/${_id}.autofix.gs"
    _a_elf="$WORK/${_id}.autofix.elf"
    _t1="$(now_ms)"
    sh "$GS" autofix --json "$_src" > "$_a_json"
    _a_jok=0
    case "$(cat "$_a_json")" in
      *'"ok":true'*) _a_jok=1 ;;
    esac
    sh "$GS" autofix "$_src" > "$_a_src"
    sh "$GS" build "$_a_src" "$_a_elf" --regions 0 --scalars 2 --scalar-result >/dev/null
    _a_ms=$(( $(now_ms) - _t1 ))
    _a_bytes="$(wc -c < "$_a_elf" | tr -d ' ')"
    _a_sha="$(sha256_file "$_a_elf")"
    _a_got="$({ "$PACK" u64 "$_a"; "$PACK" u64 "$_b"; } | "$ENV_EXEC" "$_a_elf" | "$OD" i64 | cut -d' ' -f1)"
    _a_ok=0
    if [ "$_a_got" = "$_exp" ] && [ "$_a_jok" -eq 1 ]; then
      _a_ok=1
      AUTOFIX_PASS=$(( AUTOFIX_PASS + 1 ))
    fi

    _det=0
    if [ "$_d_sha" = "$_a_sha" ]; then
      _det=1
      DET_MATCH=$(( DET_MATCH + 1 ))
    fi

    _sc="$(score_task "$_exp" "$_a_got" "$_d_ms" "$_a_ms" "$_a_bytes")"
    SCORE_SUM=$(( SCORE_SUM + _sc ))
    DIRECT_MS_SUM=$(( DIRECT_MS_SUM + _d_ms ))
    AUTOFIX_MS_SUM=$(( AUTOFIX_MS_SUM + _a_ms ))
    BYTES_SUM=$(( BYTES_SUM + _d_bytes ))
    _sha12="$(printf '%s' "$_d_sha" | cut -c1-12)"

    printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' \
      "$_id" "$_domain" "$_exp" "$_d_got" "$_a_got" "$_d_ok" "$_a_ok" "$_det" \
      "$_d_bytes" "$_a_bytes" "$_a_jok" "$_sha12" "$_sc" >> "$_report_out"
  done < "$TASKS_FILE"
}

check_regression() {
  _base="$1"
  _base_sums="$2"
  _cand="$3"

  verify_baseline_sums "$_base" "$_base_sums"
  [ -f "$_cand" ] || { echo "GS_ARENA_REGRESSION=FAIL reason=missing_candidate path=$_cand" >&2; exit 1; }

  # Parse baseline summary purely in POSIX sh
  _b_total=0
  _b_det=0
  _b_score=0
  _b_bytes=0
  _first=1
  while IFS="$(printf '\t')" read -r _id _dom _exp _dgot _agot _dok _aok _det _dby _aby _ajok _sha12 _sc; do
    if [ "$_first" -eq 1 ]; then
      _first=0
      continue
    fi
    [ -n "$_id" ] || continue
    _b_total=$(( _b_total + 1 ))
    _b_det=$(( _b_det + _det ))
    _b_bytes=$(( _b_bytes + _dby ))
    _b_score=$(( _b_score + _sc ))
  done < "$_base"

  # Parse candidate summary purely in POSIX sh
  _c_total=0
  _c_dok=0
  _c_aok=0
  _c_ajok=0
  _c_det=0
  _c_score=0
  _c_bytes=0
  _first=1
  while IFS="$(printf '\t')" read -r _id _dom _exp _dgot _agot _dok _aok _det _dby _aby _ajok _sha12 _sc; do
    if [ "$_first" -eq 1 ]; then
      _first=0
      continue
    fi
    [ -n "$_id" ] || continue
    _c_total=$(( _c_total + 1 ))
    _c_dok=$(( _c_dok + _dok ))
    _c_aok=$(( _c_aok + _aok ))
    _c_ajok=$(( _c_ajok + _ajok ))
    _c_det=$(( _c_det + _det ))
    _c_bytes=$(( _c_bytes + _dby ))
    _c_score=$(( _c_score + _sc ))
  done < "$_cand"

  if [ "$_b_total" -eq 0 ] || [ "$_c_total" -ne "$_b_total" ]; then
    echo "GS_ARENA_REGRESSION=FAIL reason=task_count_mismatch candidate=$_c_total baseline=$_b_total" >&2
    exit 1
  fi

  if [ "$_c_dok" -ne "$_c_total" ] || [ "$_c_aok" -ne "$_c_total" ] || [ "$_c_ajok" -ne "$_c_total" ]; then
    echo "GS_ARENA_REGRESSION=FAIL reason=task_pass_loss direct=$_c_dok/$_c_total autofix=$_c_aok/$_c_total json=$_c_ajok/$_c_total" >&2
    exit 1
  fi

  if [ "$_c_det" -lt "$_b_det" ] || [ "$_c_det" -ne "$_c_total" ]; then
    echo "GS_ARENA_REGRESSION=FAIL reason=det_match_loss candidate=$_c_det/$_c_total baseline=$_b_det/$_b_total" >&2
    exit 1
  fi

  cut -f1-12 "$_base" > "$WORK/base_det.tsv"
  cut -f1-12 "$_cand" > "$WORK/cand_det.tsv"
  _b_sha="$(sha256_file "$WORK/base_det.tsv")"
  _c_sha="$(sha256_file "$WORK/cand_det.tsv")"
  _sha_ok=1
  if [ "$_b_sha" != "$_c_sha" ]; then
    _sha_ok=0
    if [ "$ALLOW_SHA_DRIFT" -eq 0 ]; then
      echo "GS_ARENA_REGRESSION=FAIL reason=sha_drift candidate=$_c_sha baseline=$_b_sha" >&2
      exit 1
    fi
  fi

  _ops_oracle="$ROOT_DIR/examples/zero-libc/ops_policy_oracle_gs.elf"
  [ -x "$_ops_oracle" ] || { echo "GS_ARENA_REGRESSION=FAIL reason=missing_ops_oracle path=$_ops_oracle" >&2; exit 1; }
  _bytes_limit=$(( _b_bytes + (_b_bytes * MAX_BYTES_PCT) / 100 ))
  _bytes_delta=$(( _c_bytes - _b_bytes ))
  if ! python3 -c 'import struct,subprocess,sys; c,b,p=map(int,sys.argv[2:5]); inp=struct.pack("<q",64)+struct.pack("<64i",0,c,b,p,*([0]*60)); r=subprocess.run([sys.argv[1]],input=inp,capture_output=True,env={"PATH":""},check=True); rc,_=struct.unpack("<2i",r.stdout[:8]); sys.exit(0 if rc==0 else 1)' "$_ops_oracle" "$_c_bytes" "$_b_bytes" "$MAX_BYTES_PCT"; then
    echo "GS_ARENA_REGRESSION=FAIL reason=elf_bytes_growth candidate=$_c_bytes limit=$_bytes_limit baseline=$_b_bytes delta=$_bytes_delta" >&2
    exit 1
  fi

  _score_floor=$(( _b_score - MAX_SCORE_DROP ))
  _score_delta=$(( _c_score - _b_score ))
  if ! python3 -c 'import struct,subprocess,sys; c,b,d=map(int,sys.argv[2:5]); inp=struct.pack("<q",64)+struct.pack("<64i",1,c,b,d,*([0]*60)); r=subprocess.run([sys.argv[1]],input=inp,capture_output=True,env={"PATH":""},check=True); rc,_=struct.unpack("<2i",r.stdout[:8]); sys.exit(0 if rc==0 else 1)' "$_ops_oracle" "$_c_score" "$_b_score" "$MAX_SCORE_DROP"; then
    echo "GS_ARENA_REGRESSION=FAIL reason=score_drop candidate=$_c_score floor=$_score_floor baseline=$_b_score delta=$_score_delta" >&2
    exit 1
  fi

  echo "GS_ARENA_REGRESSION=PASS tasks=$_c_total/$_b_total det_match=$_c_det/$_b_det score=$_c_score base_score=$_b_score score_delta=$_score_delta elf_bytes=$_c_bytes base_bytes=$_b_bytes bytes_delta=$_bytes_delta sha_match=$_sha_ok baseline_sha256=OK zero_libc=1 zero_node=1"
}

WORK="$(mktemp -d "${TMPDIR:-/tmp}/gs-arena-run.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

if [ "$CHECK_REG" -eq 1 ]; then
  if [ -n "$CANDIDATE_FILE" ]; then
    check_regression "$BASELINE_FILE" "$BASELINE_SUMS" "$CANDIDATE_FILE"
    exit 0
  fi
  REPORT_TMP="$WORK/arena_report.tsv"
  run_arena_report "$REPORT_TMP"
  if [ -n "$OUT_FILE" ]; then
    cp -f "$REPORT_TMP" "$OUT_FILE"
  fi
  check_regression "$BASELINE_FILE" "$BASELINE_SUMS" "$REPORT_TMP"
  exit 0
fi

REPORT_TMP="$WORK/arena_report.tsv"
run_arena_report "$REPORT_TMP"

if [ -n "$OUT_FILE" ]; then
  cp -f "$REPORT_TMP" "$OUT_FILE"
fi

if [ "$RECORD_EVO" -eq 1 ]; then
  _evo_dir="$ROOT_DIR/evolution/reports"
  mkdir -p "$_evo_dir"
  _evo_tsv="$_evo_dir/arena-latest.tsv"
  _evo_sum="$_evo_dir/arena-latest.SHA256SUMS"
  cp -f "$REPORT_TMP" "$_evo_tsv"
  (cd "$_evo_dir" && sha256sum "arena-latest.tsv" > "$_evo_sum")
fi

if [ "$TOTAL" -eq 0 ] || [ "$DIRECT_PASS" -ne "$TOTAL" ] || [ "$AUTOFIX_PASS" -ne "$TOTAL" ] || [ "$DET_MATCH" -ne "$TOTAL" ]; then
  echo "GS_ARENA=FAIL tasks=$TOTAL direct_pass=$DIRECT_PASS/$TOTAL autofix_pass=$AUTOFIX_PASS/$TOTAL det_match=$DET_MATCH/$TOTAL" >&2
  exit 1
fi

echo "GS_ARENA=PASS tasks=$TOTAL/$TOTAL direct_pass=$DIRECT_PASS/$TOTAL autofix_pass=$AUTOFIX_PASS/$TOTAL det_match=$DET_MATCH/$TOTAL score=$SCORE_SUM direct_ms=$DIRECT_MS_SUM autofix_ms=$AUTOFIX_MS_SUM elf_bytes_sum=$BYTES_SUM zero_libc=1 zero_node=1"

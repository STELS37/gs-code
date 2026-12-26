#!/bin/sh
# Pillar 5: Executable Domain Law & Witness Verifier + Counterexample Engine.
# Pure POSIX sh + pure-GS gs_law_extract.elf + zero-libc GS S1-S5 compiler (0 awk, 0 Node, 0 Python, 0 new .c, 0 /tmp).
#
# Parses all `law <name> { binds: <fn>; [when: <e>;] [must: <e>;] [forbid: <e>;] witness: (a, b, ...) => expected; }`
# blocks in <entry.gs> (plus transitive local imports), compiles a zero-libc pure-GS
# verification harness via S1-S5, executes it natively on the CPU, and fails closed
# with an exact counterexample on any violation.
#
# Usage:
#   scripts/gs-law-verify.sh <entry.gs>
#   scripts/gs-law-verify.sh --dir <directory>
set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <entry.gs> | --dir <directory>" >&2
  exit 2
fi

if [ "$1" = "--dir" ]; then
  [ "$#" -ge 2 ] || { echo "GS_LAW_ERROR: --dir requires <directory>" >&2; exit 2; }
  DIR_TARGET="$2"
  [ -d "$DIR_TARGET" ] || { echo "GS_LAW_ERROR: missing directory: $DIR_TARGET" >&2; exit 1; }
  _sdir=$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)
  _rdir=$(CDPATH= cd -- "$_sdir/.." && pwd)
  mkdir -p "$_rdir/.gs-cache"
  _dwork="$_rdir/.gs-cache/.gs-law-dir-$$"
  mkdir -p "$_dwork"
  trap 'rm -rf "$_dwork"' EXIT HUP INT TERM
  _files=0; _pids=""
  _walk_gs() {
    _wg_dir="$1"; _wg_rem="$2"
    for _wg_e in "$_wg_dir"/*; do
      [ -e "$_wg_e" ] || continue
      if [ -f "$_wg_e" ] && [ "${_wg_e%.gs}" != "$_wg_e" ]; then
        printf '%s\n' "$_wg_e"
      elif [ -d "$_wg_e" ] && [ ! -L "$_wg_e" ] && [ "$_wg_rem" -gt 1 ]; then
        _walk_gs "$_wg_e" $((_wg_rem - 1))
      fi
    done
  }
  for _f in $(_walk_gs "$DIR_TARGET" 3 | LC_ALL=C sort); do
    _hl=0; _tab=$(printf '\t'); while IFS= read -r _ll || [ -n "$_ll" ]; do _lt="${_ll#${_ll%%[![:space:]]*}}"; case "$_lt" in "law "[A-Za-z_]*|"law${_tab}"[A-Za-z_]*) _hl=1; break ;; esac; done < "$_f"; [ "$_hl" -eq 1 ] || continue
    _files=$((_files + 1))
    _idx=$(printf '%04d' "$_files")
    (
      if "$0" "$_f" > "$_dwork/$_idx.out" 2> "$_dwork/$_idx.err"; then
        echo 0 > "$_dwork/$_idx.rc"
      else
        echo $? > "$_dwork/$_idx.rc"
      fi
    ) &
    _pids="$_pids $!"
  done
  _failed=0
  for _p in $_pids; do
    wait "$_p" || _failed=1
  done
  _passed=0; _laws=0; _wits=0
  _i=1
  while [ "$_i" -le "$_files" ]; do
    _idx=$(printf '%04d' "$_i")
    [ -s "$_dwork/$_idx.out" ] && cat "$_dwork/$_idx.out"
    [ -s "$_dwork/$_idx.err" ] && cat "$_dwork/$_idx.err" >&2
    _rc=1
    [ -f "$_dwork/$_idx.rc" ] && IFS= read -r _rc < "$_dwork/$_idx.rc"
    if [ "$_rc" -eq 0 ]; then
      _passed=$((_passed + 1))
      _line=""; while IFS= read -r _tl || [ -n "$_tl" ]; do _line="$_tl"; done < "$_dwork/$_idx.out"
      _fl=0; _fw=0
      for _tok in $_line; do
        case "$_tok" in
          laws=*) _fl=${_tok#*=} ;;
          witnesses=*) _fw=${_tok#*=} ;;
        esac
      done
      _laws=$((_laws + ${_fl:-0}))
      _wits=$((_wits + ${_fw:-0}))
    else
      _failed=$((_failed + 1))
    fi
    _i=$((_i + 1))
  done
  if [ "$_failed" -gt 0 ]; then
    echo "GS_LAW_VERIFY_DIR=FAIL files=$_passed/$_files laws=$_laws witnesses=$_wits dir=$DIR_TARGET" >&2
    exit 1
  fi
  echo "GS_LAW_VERIFY_DIR=PASS files=$_passed/$_files laws=$_laws witnesses=$_wits dir=$DIR_TARGET"
  exit 0
fi

ENTRY="$1"
[ -f "$ENTRY" ] || { echo "GS_LAW_ERROR: missing file: $ENTRY" >&2; exit 1; }

SCRIPT_DIR=$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
SEM_LOWER="$SCRIPT_DIR/gs-semantic-lower.sh"
REC_LOWER="$SCRIPT_DIR/pure-gs/gs_record_lower_cli.elf"
EFF_BPF="$SCRIPT_DIR/gs-effect-bpf.sh"
BUILD_SH="$SCRIPT_DIR/gs-build.sh"

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.gs-law-verify-$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# Collect transitive local imports + entry
FILES=""
if [ -x "$BUILD_SH" ]; then
  DEPS=$("$BUILD_SH" --list-deps "$ENTRY" 2>/dev/null || true)
  if [ -n "$DEPS" ]; then
    FILES="$DEPS
$ENTRY"
  else
    FILES="$ENTRY"
  fi
else
  FILES="$ENTRY"
fi

# Step 1: Parse laws, target fn parameter lists, and generate harness + witness metadata TSV
HARNESS_RAW="$WORK/law_harness.raw.gs"
META_TSV="$WORK/law_meta.tsv"
COUNTS_FILE="$WORK/law_counts.txt"

LAW_EXTRACT_ELF="$SCRIPT_DIR/pure-gs/gs_law_extract.elf"
_law_args=""
while IFS= read -r _lf || [ -n "$_lf" ]; do
  [ -n "$_lf" ] && [ -f "$_lf" ] && _law_args="$_law_args $_lf"
done <<EOF_LAWF
$FILES
EOF_LAWF
set -f
# shellcheck disable=SC2086
env -i PATH="" "$LAW_EXTRACT_ELF" "$HARNESS_RAW" "$META_TSV" "$COUNTS_FILE" $_law_args
set +f

set -- $(cat "$COUNTS_FILE")
LAW_N="$1"
TOTAL_W="$2"

if [ "$LAW_N" -eq 0 ]; then
  echo "GS_LAW_VERIFY=PASS laws=0 witnesses=0 file=$ENTRY"
  exit 0
fi

# Step 2: Lower semantic constructs -> records -> strip effects -> compile to zero-libc ELF64
HARNESS_SEM="$WORK/law_harness.sem.gs"
HARNESS_REC="$WORK/law_harness.rec.gs"
HARNESS_CLEAN="$WORK/law_harness.clean.gs"
HARNESS_ELF="$WORK/law_harness.elf"

sh "$SEM_LOWER" "$HARNESS_RAW" "$HARNESS_SEM"
sh "$REC_LOWER" "$HARNESS_SEM" "$HARNESS_REC"
_he=0; _tab=$(printf '\t'); while IFS= read -r _el || [ -n "$_el" ]; do _et="${_el#${_el%%[![:space:]]*}}"; case "$_et" in "effect("*|"effect ("*|"effect${_tab}("*) _he=1; break ;; esac; done < "$HARNESS_REC"
if [ -f "$EFF_BPF" ] && [ "$_he" -eq 1 ]; then
  sh "$EFF_BPF" --strip "$HARNESS_REC" "$HARNESS_CLEAN"
else
  cp "$HARNESS_REC" "$HARNESS_CLEAN"
fi

WORDS=$((TOTAL_W * 2))
sh "$SCRIPT_DIR/gs-selfhost-compile.sh" "$HARNESS_CLEAN" "$HARNESS_ELF" \
  --ordinal -1 --regions 1 --scalars 0 --geo "${WORDS},0,0" --region-result >/dev/null

# Step 3: Execute zero-libc ELF64 harness on real CPU
emit_byte() { printf "\\$(printf '%03o' "$1")"; }
emit_u64_le() {
  _v="$1"; _i=0
  while [ "$_i" -lt 8 ]; do emit_byte $((_v & 255)); _v=$((_v >> 8)); _i=$((_i + 1)); done
}
emit_i32_le() {
  _v="$1"; [ "$_v" -lt 0 ] && _v=$((4294967296 + _v))
  emit_byte $((_v & 255)); emit_byte $(((_v >> 8) & 255))
  emit_byte $(((_v >> 16) & 255)); emit_byte $(((_v >> 24) & 255))
}
read_i32_le() { _v=$(od -An -td4 -j $(( $3 + $2 * 4 )) -N 4 "$1"); set -- $_v; printf '%s' "${1:-}"; }

{
  emit_u64_le "$WORDS"
  _k=0
  while [ "$_k" -lt "$WORDS" ]; do
    emit_i32_le 0
    _k=$((_k + 1))
  done
} > "$WORK/in.bin"

"$HARNESS_ELF" < "$WORK/in.bin" > "$WORK/out.bin"

OUT_SZ=$("$SCRIPT_DIR/pure-gs/gs_fsize.elf" "$WORK/out.bin")
HDR=0
[ "$OUT_SZ" -eq $((8 + WORDS * 4)) ] && HDR=8

# Step 4: Inspect every witness result and report exact counterexamples on violation
FAILS=0
while IFS='	' read -r _wi _lname _widx _tfn _win _wexp; do
  _off_res=$(( (_wi - 1) * 2 ))
  _off_chk=$(( _off_res + 1 ))
  _got=$(read_i32_le "$WORK/out.bin" "$_off_res" "$HDR")
  _code=$(read_i32_le "$WORK/out.bin" "$_off_chk" "$HDR")
  if [ "$_code" -ne 0 ]; then
    FAILS=$((FAILS + 1))
    case "$_code" in
      1) _reason="witness_mismatch" ;;
      2) _reason="must_failed" ;;
      3) _reason="forbid_triggered" ;;
      *) _reason="code_$_code" ;;
    esac
    echo "GS_LAW_VIOLATION law=$_lname fn=$_tfn witness=#$_widx input=($_win) got=$_got expected=$_wexp reason=$_reason" >&2
  fi
done < "$META_TSV"

if [ "$FAILS" -gt 0 ]; then
  echo "GS_LAW_VERIFY=FAIL laws=$LAW_N witnesses=$TOTAL_W violations=$FAILS file=$ENTRY" >&2
  exit 1
fi

echo "GS_LAW_VERIFY=PASS laws=$LAW_N witnesses=$TOTAL_W file=$ENTRY"

#!/bin/sh
# Pillar 5: Deterministic Execution Trace Replay Verifier (`gs trace-replay`).
# Pure POSIX sh + zero-libc ELF64 execution (0 Node, 0 Python, 0 new .c, 0 /tmp).
#
# Usage:
#   scripts/gs-trace-replay.sh --verify <binary.elf> <traces.tsv> --region <words>
#   scripts/gs-trace-replay.sh --verify <binary.elf> <traces.tsv> --scalars <count>
set -eu

if [ "$#" -lt 5 ]; then
  echo "Usage: $0 --verify <binary.elf> <traces.tsv> [--region <words> | --scalars <count>]" >&2
  exit 2
fi

MODE="$1"
ELF="$2"
TRACE="$3"
ABI_FLAG="$4"
ABI_N="$5"

[ "$MODE" = "--verify" ] || { echo "GS_REPLAY_ERROR: unsupported mode: $MODE" >&2; exit 2; }
[ -x "$ELF" ] || { echo "GS_REPLAY_ERROR: missing executable: $ELF" >&2; exit 1; }
[ -f "$TRACE" ] || { echo "GS_REPLAY_ERROR: missing trace file: $TRACE" >&2; exit 1; }

SCRIPT_DIR=$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.gs-trace-replay-$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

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
read_i64_le() { _v=$(od -An -td8 -j 0 -N 8 "$1"); set -- $_v; printf '%s' "${1:-}"; }

PASSED=0
FAILED=0
IDX=0

while IFS= read -r _line || [ -n "$_line" ]; do
  case "$_line" in
    ''|'#'*) continue ;;
  esac
  IDX=$((IDX + 1))
  _tab=$(printf '\t')
  _in_csv="${_line%%"$_tab"*}"
  _rest="${_line#*"$_tab"}"
  _exp_csv="${_rest%%"$_tab"*}"

  if [ "$ABI_FLAG" = "--region" ]; then
    {
      emit_u64_le "$ABI_N"
      _old_ifs="$IFS"
      IFS=','
      for _w in $_in_csv; do
        emit_i32_le "$_w"
      done
      IFS="$_old_ifs"
    } > "$WORK/in.bin"

    "$ELF" < "$WORK/in.bin" > "$WORK/out.bin"
    _sz=$("$SCRIPT_DIR/pure-gs/gs_fsize.elf" "$WORK/out.bin")
    _hdr=0
    [ "$_sz" -eq $((8 + ABI_N * 4)) ] && _hdr=8

    _got_csv=""
    _k=0
    while [ "$_k" -lt "$ABI_N" ]; do
      _v=$(read_i32_le "$WORK/out.bin" "$_k" "$_hdr")
      if [ -z "$_got_csv" ]; then _got_csv="$_v"; else _got_csv="${_got_csv},${_v}"; fi
      _k=$((_k + 1))
    done

    if [ "$_got_csv" != "$_exp_csv" ]; then
      FAILED=$((FAILED + 1))
      echo "GS_REPLAY_MISMATCH trace=#$IDX input=($_in_csv) got=($_got_csv) expected=($_exp_csv)" >&2
    else
      PASSED=$((PASSED + 1))
    fi
  elif [ "$ABI_FLAG" = "--scalars" ]; then
    {
      _old_ifs="$IFS"
      IFS=','
      for _w in $_in_csv; do
        emit_u64_le "$_w"
      done
      IFS="$_old_ifs"
    } > "$WORK/in.bin"

    "$ELF" < "$WORK/in.bin" > "$WORK/out.bin"
    _got=$(read_i64_le "$WORK/out.bin")
    if [ "$_got" != "$_exp_csv" ]; then
      FAILED=$((FAILED + 1))
      echo "GS_REPLAY_MISMATCH trace=#$IDX input=($_in_csv) got=$_got expected=$_exp_csv" >&2
    else
      PASSED=$((PASSED + 1))
    fi
  else
    echo "GS_REPLAY_ERROR: unknown ABI flag $ABI_FLAG" >&2
    exit 2
  fi
done < "$TRACE"

if [ "$FAILED" -gt 0 ]; then
  echo "GS_REPLAY=FAIL passed=$PASSED failed=$FAILED total=$IDX elf=$ELF" >&2
  exit 1
fi

echo "GS_REPLAY=PASS traces=$PASSED/$IDX elf=$ELF"

#!/bin/sh
# Pillar 1B: Static `effect(...)` Call-Graph Checker & Automatic seccomp-BPF Synthesizer.
# Zero Node, zero Python, zero libc runtime. Pure POSIX sh + compiled pure-GS ELF64.
#
# Syntax supported on any GS function (single-line or immediately preceding line):
#   effect(pure) fn add(a: int, b: int) -> int = a + b;
#   effect(fs_ro, stdout) fn main_fn(r: ints) -> ints = ...;
#   effect(openat, read, write, close, exit_group)
#   fn cli_open_read_exit(x:int) -> int = ...;
#
# Usage:
#   scripts/gs-effect-bpf.sh --check <src.gs> [--entry <fn>]
#   scripts/gs-effect-bpf.sh --strip <in.gs> <out.gs>
#   scripts/gs-effect-bpf.sh --emit-bpf-hex <src.gs> [--entry <fn>]
#   scripts/gs-effect-bpf.sh --emit-bpf-bin <src.gs> <out.bpf> [--entry <fn>]
set -eu

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 [--check <src.gs> | --strip <in.gs> <out.gs> | --emit-bpf-hex <src.gs> | --emit-bpf-bin <src.gs> <out.bpf>] [--entry <fn>]" >&2
  exit 2
fi

MODE="$1"
SRC="$2"
OUT=""
ENTRY=""
shift 2

if [ "$MODE" = "--strip" ] || [ "$MODE" = "--emit-bpf-bin" ]; then
  [ "$#" -ge 1 ] || { echo "GS_EFFECT_ERROR: missing output path" >&2; exit 2; }
  OUT="$1"
  shift 1
fi

while [ "$#" -gt 0 ]; do
  case "$1" in
    --entry)
      [ "$#" -ge 2 ] || { echo "GS_EFFECT_ERROR: --entry requires function name" >&2; exit 2; }
      ENTRY="$2"
      shift 2
      ;;
    *)
      echo "GS_EFFECT_ERROR: unknown option: $1" >&2
      exit 2
      ;;
  esac
done

[ -f "$SRC" ] || { echo "GS_EFFECT_ERROR: missing source file: $SRC" >&2; exit 1; }

if [ "$MODE" = "--strip" ]; then
  {
    while IFS= read -r _line || [ -n "$_line" ]; do
      _trim="$_line"
      while :; do case "$_trim" in " "*|"	"*) _trim="${_trim#?}" ;; *) break ;; esac; done
      case "$_trim" in
        effect\(*|effect\ *\(*)
          _after_p="${_trim#*)}"
          _after_t="$_after_p"
          while :; do case "$_after_t" in " "*|"	"*) _after_t="${_after_t#?}" ;; *) break ;; esac; done
          case "$_trim" in
            effect\(*\)*|effect\ *\(*\)*)
              if [ -z "$_after_t" ]; then
                continue
              fi
              case "$_after_t" in
                fn\ *) printf '%s\n' "$_after_t" ;;
                *) printf '%s\n' "$_line" ;;
              esac
              ;;
            *) printf '%s\n' "$_line" ;;
          esac
          ;;
        *) printf '%s\n' "$_line" ;;
      esac
    done
  } < "$SRC" > "$OUT"
  exit 0
fi

SCRIPT_DIR="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
EFFECT_ELF="$SCRIPT_DIR/pure-gs/gs_effect_bpf.elf"
if [ ! -x "$EFFECT_ELF" ]; then
  echo "GS_EFFECT_ERROR: missing elf: $EFFECT_ELF" >&2
  exit 1
fi

if [ "$MODE" = "--check" ] || [ "$MODE" = "--emit-bpf-hex" ]; then
  if [ -n "$ENTRY" ]; then
    exec "$EFFECT_ELF" "$MODE" "$SRC" "$ENTRY"
  else
    exec "$EFFECT_ELF" "$MODE" "$SRC"
  fi
fi

if [ "$MODE" = "--emit-bpf-bin" ]; then
  if [ -n "$ENTRY" ]; then
    exec "$EFFECT_ELF" --emit-bpf-bin "$SRC" "$OUT" "$ENTRY"
  else
    exec "$EFFECT_ELF" --emit-bpf-bin "$SRC" "$OUT"
  fi
fi

echo "GS_EFFECT_ERROR: unsupported mode: $MODE" >&2
exit 2

#!/bin/sh
# Pillar 5: Zero-MD Self-Describing Semantic Lowering & Static Verification Pass.
# Pure POSIX sh wrapper -> zero-libc pure-GS ELF64 (0 Node, 0 Python, 0 awk, 0 new .c).
#
# First-class Zero-MD constructs lowered with +0 B ELF64 overhead:
#   1. enum Name { A, B = 2, C };           -> lowers Name::Variant -> integer discriminant
#   2. match (expr) { Enum::A => e1, ... }  -> static exhaustiveness check + nested ternary lowering
#   3. machine Name { state ...; initial S; terminal T; transition A -> B; };
#                                           -> reachability & deadlock check + Name::State & Name::can_transition(a,b)
#   4. topology Name { node A [effect(...)]; edge A -> B; forbid A -> C; };
#      + node(A) fn foo(...)                -> static cross-node call & forbid verification
#   5. law name { binds: fn; ... };         -> validated structurally & stripped for S1-S5 (verified by gs-law-verify.sh)
#
# Usage:
#   scripts/gs-semantic-lower.sh <in.gs> <out.gs> [--schema <dep.gs> ...]
#   scripts/gs-semantic-lower.sh --check <in.gs> [--schema <dep.gs> ...]
#   scripts/gs-semantic-lower.sh --check-topology <in.gs> [--schema <dep.gs> ...]
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ELF="$SCRIPT_DIR/pure-gs/gs_semantic_lower.elf"

MODE="lower"
IN_FILE=""
OUT_FILE=""

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 [--check <in.gs> | --check-topology <in.gs> | <in.gs> <out.gs>] [--schema <dep.gs> ...]" >&2
  exit 2
fi

case "$1" in
  --check)
    MODE="check"
    IN_FILE="$2"
    shift 2
    ;;
  --check-topology)
    MODE="check-topology"
    IN_FILE="$2"
    shift 2
    ;;
  *)
    MODE="lower"
    IN_FILE="$1"
    OUT_FILE="$2"
    shift 2
    ;;
esac

# Collect --schema arguments into positional parameters for POSIX sh exec
SCHEMA_COUNT=0
set -- "$@" --__END_ARGS__
while [ "$1" != "--__END_ARGS__" ]; do
  case "$1" in
    --schema)
      shift
      if [ "$1" = "--__END_ARGS__" ] || [ -z "$1" ]; then
        echo "GS_SEMANTIC_ERROR: --schema requires a path" >&2
        exit 2
      fi
      SCHEMA_COUNT=$((SCHEMA_COUNT + 1))
      set -- "$@" "$1"
      shift
      ;;
    *)
      echo "GS_SEMANTIC_ERROR: unknown option: $1" >&2
      exit 2
      ;;
  esac
done
shift # consume --__END_ARGS__

[ -f "$IN_FILE" ] || { echo "GS_SEMANTIC_ERROR: missing input file: $IN_FILE" >&2; exit 1; }

# Fast path: if no Pillar-5 constructs exist and no schemas passed, copy verbatim
if [ "$MODE" = "lower" ] && [ "$SCHEMA_COUNT" -eq 0 ]; then
  _hsem=0; _t=$(printf '\t'); while IFS= read -r _sl || [ -n "$_sl" ]; do _st="${_sl#${_sl%%[![:space:]]*}}"; case "$_st" in "enum "*|"enum${_t}"*|"machine "*|"machine${_t}"*|"topology "*|"topology${_t}"*|"law "*|"law${_t}"*|"node("*|"node${_t}"*|*" match("*|*" match ("*|*"${_t}match("*|*"::can_transition("*) _hsem=1; break ;; esac; done < "$IN_FILE"
  if [ "$_hsem" -eq 0 ]; then
    cp "$IN_FILE" "$OUT_FILE"
    exit 0
  fi
fi

[ -x "$ELF" ] || { echo "GS_SEMANTIC_ERROR: missing executable: $ELF" >&2; exit 1; }

if [ "$MODE" = "lower" ]; then
  TMP_OUT="${OUT_FILE}.tmp.$$"
  trap 'rm -f "$TMP_OUT"' EXIT HUP INT TERM
  if "$ELF" "$MODE" "$IN_FILE" "$@" > "$TMP_OUT"; then
    mv -f "$TMP_OUT" "$OUT_FILE"
    trap - EXIT HUP INT TERM
    exit 0
  else
    rc=$?
    rm -f "$TMP_OUT"
    trap - EXIT HUP INT TERM
    exit "$rc"
  fi
else
  exec "$ELF" "$MODE" "$IN_FILE" "$@"
fi

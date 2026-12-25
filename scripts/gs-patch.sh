#!/bin/sh
# Pure-POSIX atomic symbol-level patcher for monolithic .gs files
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
# Backed by tools/gs-symbol-store/gs-symbol-store.sh with transactional
# SHA-256 verification (--expect-sha256 / --expect-file-sha256).
# Optional workflow flags: --dedup, --dedup-strict, --effect-check, --law <manifest.law|dir>, --replay <elf> <traces.tsv>, --rebuild <out.elf>
# Transactional rollback: if --dedup-strict, --effect-check, --law, --replay, or --rebuild fails,
# TARGET_FILE is restored byte-for-byte from .gs-cache/ (0 /tmp usage).
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
STORE="$ROOT/tools/gs-symbol-store/gs-symbol-store.sh"

RUN_DEDUP=0
DEDUP_STRICT=0
RUN_EFFECT=0
RUN_LAW=0
NO_LAW_CHECK=0
LAW_MANIFEST=""
REPLAY_ELF=""
REPLAY_TSV=""
RUN_TOPO=0
RUN_SEM=0
REBUILD_OUT=""
REBUILD_FLAGS=""
TARGET_FILE=""
HAS_EXTRA=0
for _a in "$@"; do
  case "$_a" in
    --dedup|--dedup-strict|--effect-check|--law|--law-check|--no-law-check|--replay|--topology-check|--semantic-check|--rebuild) HAS_EXTRA=1 ;;
  esac
done
# Auto-enable transactional inline law+witness verification when target .gs contains `law <name> {`
if [ "$HAS_EXTRA" -eq 0 ] && [ -n "${1:-}" ] && [ -f "$1" ]; then
  if grep -qE '^[[:space:]]*law[[:space:]]+[A-Za-z_][A-Za-z0-9_]*[[:space:]]*\{' "$1"; then
    RUN_LAW=1
    HAS_EXTRA=1
  fi
fi
if [ "$HAS_EXTRA" -eq 0 ]; then
  exec "$STORE" patch "$@"
fi

# Strip wrapper-only flags and forward remaining args to gs-symbol-store.sh patch
set -- "$@" "__GS_PATCH_END__"
while [ "$1" != "__GS_PATCH_END__" ]; do
  case "$1" in
    --dedup) RUN_DEDUP=1; shift ;;
    --dedup-strict) RUN_DEDUP=1; DEDUP_STRICT=1; shift ;;
    --effect-check) RUN_EFFECT=1; shift ;;
    --law)
      LAW_MANIFEST="${2:-}"
      if [ -z "$LAW_MANIFEST" ] || [ "$LAW_MANIFEST" = "__GS_PATCH_END__" ]; then
        echo "GS_PATCH=FAIL missing_law_manifest" >&2
        exit 2
      fi
      shift 2
      ;;
    --replay)
      REPLAY_ELF="${2:-}"
      REPLAY_TSV="${3:-}"
      if [ -z "$REPLAY_ELF" ] || [ -z "$REPLAY_TSV" ] || [ "$REPLAY_ELF" = "__GS_PATCH_END__" ] || [ "$REPLAY_TSV" = "__GS_PATCH_END__" ]; then
        echo "GS_PATCH=FAIL missing_replay_args" >&2
        exit 2
      fi
      shift 3
      ;;
    --law-check) RUN_LAW=1; shift ;;
    --no-law-check) NO_LAW_CHECK=1; RUN_LAW=0; shift ;;
    --topology-check) RUN_TOPO=1; shift ;;
    --semantic-check) RUN_SEM=1; shift ;;
    --rebuild)
      REBUILD_OUT="${2:-}"
      [ -n "$REBUILD_OUT" ] || { echo "GS_PATCH=FAIL missing_rebuild_out" >&2; exit 2; }
      shift 2
      ;;
    --ordinal|--regions|--scalars|--bool-mask)
      REBUILD_FLAGS="$REBUILD_FLAGS $1 ${2:-}"
      shift 2
      ;;
    --scalar-result|--zero-owned|--no-isolate)
      REBUILD_FLAGS="$REBUILD_FLAGS $1"
      shift
      ;;
    *)
      case "$1" in
        -*) ;;
        *) [ -n "$TARGET_FILE" ] || TARGET_FILE="$1" ;;
      esac
      set -- "$@" "$1"
      shift
      ;;
  esac
done
shift # drop __GS_PATCH_END__

SNAP=""
cleanup_snap() {
  [ -n "$SNAP" ] && rm -f "$SNAP"
}
trap cleanup_snap EXIT HUP INT TERM

if [ -n "$TARGET_FILE" ] && [ -f "$TARGET_FILE" ]; then
  mkdir -p "$ROOT/.gs-cache"
  SNAP="$ROOT/.gs-cache/.gs-patch-snap-$$.gs"
  cp "$TARGET_FILE" "$SNAP"
fi

rollback_and_fail() {
  _rc="$1"
  _reason="$2"
  if [ -n "$SNAP" ] && [ -f "$SNAP" ] && [ -n "$TARGET_FILE" ]; then
    cp "$SNAP" "$TARGET_FILE"
  fi
  echo "GS_PATCH=ROLLBACK reason=$_reason file=$TARGET_FILE rollback=BYTE_EXACT" >&2
  exit "$_rc"
}

"$STORE" patch "$@"

if [ "$RUN_DEDUP" -eq 1 ] && [ -n "$TARGET_FILE" ]; then
  if [ "$DEDUP_STRICT" -eq 1 ]; then
    "$SCRIPT_DIR/gs-std-dedup-check.sh" "$TARGET_FILE" --strict || rollback_and_fail $? "dedup_strict"
  else
    "$SCRIPT_DIR/gs-std-dedup-check.sh" "$TARGET_FILE"
  fi
fi

if [ "$RUN_EFFECT" -eq 1 ] && [ -n "$TARGET_FILE" ]; then
  "$SCRIPT_DIR/gs-effect-bpf.sh" --check "$TARGET_FILE" || rollback_and_fail $? "effect_check"
fi

if [ "$RUN_SEM" -eq 1 ] && [ -n "$TARGET_FILE" ]; then
  "$SCRIPT_DIR/gs-semantic-lower.sh" --check "$TARGET_FILE" || rollback_and_fail $? "semantic_check"
fi

if [ "$RUN_TOPO" -eq 1 ] && [ -n "$TARGET_FILE" ]; then
  "$SCRIPT_DIR/gs-semantic-lower.sh" --check-topology "$TARGET_FILE" || rollback_and_fail $? "topology_check"
fi

if [ "$RUN_LAW" -eq 1 ] && [ -n "$TARGET_FILE" ]; then
  "$SCRIPT_DIR/gs-law-verify.sh" "$TARGET_FILE" || rollback_and_fail $? "law_check"
fi

if [ -n "$LAW_MANIFEST" ]; then
  "$SCRIPT_DIR/gs-law-check.sh" "$LAW_MANIFEST" || rollback_and_fail $? "law_manifest"
fi

if [ -n "$REPLAY_ELF" ] && [ -n "$REPLAY_TSV" ]; then
  "$SCRIPT_DIR/gs-replay.sh" "$REPLAY_ELF" "$REPLAY_TSV" || rollback_and_fail $? "replay"
fi

if [ -n "$REBUILD_OUT" ] && [ -n "$TARGET_FILE" ]; then
  # shellcheck disable=SC2086
  "$SCRIPT_DIR/gs-incremental-build.sh" "$TARGET_FILE" "$REBUILD_OUT" --resolve-imports $REBUILD_FLAGS || rollback_and_fail $? "rebuild"
fi

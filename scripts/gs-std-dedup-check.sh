#!/bin/sh
# Pure-POSIX P5 Self-Evolving Stdlib semantic deduplication checker.
# Hashes each `fn <name>(<params>) -> <ret> = <body>;` in a .gs file with
# zero-libc gs_sha256.elf and matches against evolution/std-semantic-index.tsv
# so agents automatically reuse verified std/* functions instead of duplicating code.
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 /tmp scratch, 0 libc runtime)
#
# Usage: scripts/gs-std-dedup-check.sh <file.gs> [--strict] [--index <tsv>]
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
NATIVE_DEDUP="$ROOT_DIR/tools/gs-std-dedup/gs_std_dedup.elf"
if [ -x "$NATIVE_DEDUP" ] && [ "${GS_STD_DEDUP_FORCE_SH:-0}" != "1" ]; then
  _has_idx=0
  for _a in "$@"; do
    [ "$_a" = "--index" ] && _has_idx=1
  done
  if [ "$_has_idx" -eq 1 ]; then
    exec "$NATIVE_DEDUP" "$@"
  else
    exec "$NATIVE_DEDUP" --index "$ROOT_DIR/evolution/std-semantic-index.tsv" "$@"
  fi
fi
BIN_DIR="$ROOT_DIR/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
GS_SHA256="$BIN_DIR/gs_sha256.elf"
INDEX="$ROOT_DIR/evolution/std-semantic-index.tsv"
STRICT=0
TARGET=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    --strict) STRICT=1; shift ;;
    --index) INDEX="${2:-}"; shift 2 ;;
    -h|--help)
      echo "Usage: scripts/gs-std-dedup-check.sh <file.gs> [--strict] [--index <tsv>]"
      exit 0
      ;;
    -*)
      echo "GS_STD_DEDUP_CHECK=FAIL unknown_flag=$1" >&2
      exit 2
      ;;
    *)
      if [ -z "$TARGET" ]; then
        TARGET="$1"
      else
        echo "GS_STD_DEDUP_CHECK=FAIL extra_arg=$1" >&2
        exit 2
      fi
      shift
      ;;
  esac
done

[ -n "$TARGET" ] && [ -f "$TARGET" ] || { echo "GS_STD_DEDUP_CHECK=FAIL missing_target=$TARGET" >&2; exit 2; }
[ -f "$INDEX" ] || { echo "GS_STD_DEDUP_CHECK=FAIL missing_index=$INDEX" >&2; exit 2; }

if [ -x "$ENV_EXEC" ] && [ -x "$GS_SHA256" ]; then
  sha256_16() {
    set -- $("$ENV_EXEC" "$GS_SHA256" "$1")
    printf '%s' "$1" | cut -c1-16
  }
else
  sha256_16() {
    set -- $(sha256sum "$1")
    printf '%s' "$1" | cut -c1-16
  }
fi

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.std-dedup-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# Strip // line comments, flatten to space-separated stream, and split on ';'
sed 's|//.*$||' "$TARGET" | tr '\r\n\t' '   ' | sed 's/  */ /g' | tr ';' '\n' > "$WORK/stmts.txt"

INDEX_COUNT="$(grep -cvE '^(#|$)' "$INDEX" || true)"
CHECKED=0
HINTS=0

while IFS= read -r stmt || [ -n "$stmt" ]; do
  # Trim leading/trailing spaces
  s="$(printf '%s' "$stmt" | sed 's/^ *//; s/ *$//')"
  # Skip non-fn statements or anything before `fn `
  case "$s" in
    *"fn "*) ;;
    *) continue ;;
  esac
  # Strip any leading import/directives before `fn `
  case "$s" in
    fn\ *) ;;
    *)
      s="fn ${s#*fn }"
      ;;
  esac
  # Must contain `(` `)` `->` `=`
  case "$s" in
    fn\ *'('*')'*'->'*'='*) ;;
    *) continue ;;
  esac

  rest="${s#fn }"
  fn_name="${rest%%(*}"
  fn_name="$(printf '%s' "$fn_name" | tr -d ' ')"
  after_lp="${rest#*(}"
  params="${after_lp%%)*}"
  after_rp="${after_lp#*)}"
  after_arrow="${after_rp#*->}"
  ret="${after_arrow%%=*}"
  ret="$(printf '%s' "$ret" | tr -d ' ')"
  body="${after_arrow#*=}"

  norm_params="$(printf '%s' "$params" | tr -d ' ')"
  norm_body="$(printf '%s' "$body" | sed 's/  */ /g; s/^ //; s/ $//')"

  [ -n "$fn_name" ] && [ -n "$ret" ] && [ -n "$norm_body" ] || continue

  CHECKED=$((CHECKED + 1))
  printf '(%s)->%s=%s' "$norm_params" "$ret" "$norm_body" > "$WORK/sig.txt"
  h16="$(sha256_16 "$WORK/sig.txt")"

  # Lookup first matching canonical entry in evolution/std-semantic-index.tsv
  hit="$(grep -m 1 "^${h16}	" "$INDEX" || true)"
  if [ -n "$hit" ]; then
    TAB="$(printf '\t')"
    IFS="$TAB" read -r _h mod std_fn _ret _dup std_file <<EOF
$hit
EOF
    HINTS=$((HINTS + 1))
    printf 'STD_DEDUP_HINT fn=%s canonical_sha16=%s reuse=%s:%s file=%s\n' \
      "$fn_name" "$h16" "$mod" "$std_fn" "$std_file"
  fi
done < "$WORK/stmts.txt"

if [ "$STRICT" -eq 1 ] && [ "$HINTS" -gt 0 ]; then
  echo "GS_STD_DEDUP_CHECK=FAIL reason=duplicate_std_found checked=$CHECKED hints=$HINTS index_entries=$INDEX_COUNT zero_libc=1" >&2
  exit 1
fi

echo "GS_STD_DEDUP_CHECK=PASS checked=$CHECKED hints=$HINTS index_entries=$INDEX_COUNT zero_libc=1"

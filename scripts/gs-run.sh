#!/bin/sh
# Pure-GS Zero-Dependency App Runner (zero Python, zero Node, zero libc, zero /tmp/ releases)
# Usage:
#   sh scripts/gs-run.sh --list
#   sh scripts/gs-run.sh <app> [i64_arg1 i64_arg2 ...]
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
PURE_DIR="$ROOT/selfhost-pure-gs"
APPS_DIR="$ROOT/apps/pure-gs"
GEN_DIR="$PURE_DIR/gen"
LAUNCHER="$PURE_DIR/bin/gs_launcher_p2.elf"
GUARD_ELF="$PURE_DIR/bin/gs_elf64_guard.elf"
CACHE_DIR="$ROOT/.gs-cache"

check_zero_libc_elf64() {
  [ -f "$1" ] && [ -x "$GUARD_ELF" ] || return 1
  hdr="/tmp/gs-run-hdr.$$.bin"
  (dd if="$1" bs=4 count=1 2>/dev/null; printf '\0\0\0\0'; \
   dd if="$1" bs=1 skip=4 count=3 2>/dev/null; printf '\0\0\0\0\0'; \
   dd if="$1" bs=4 skip=4 count=1 2>/dev/null; printf '\0\0\0\0'; \
   dd if="$1" bs=4 skip=5 count=1 2>/dev/null; printf '\0\0\0\0'; \
   dd if="$1" bs=4 skip=6 count=1 2>/dev/null; printf '\0\0\0\0'; \
   dd if="$1" bs=4 skip=8 count=1 2>/dev/null; printf '\0\0\0\0'; \
   dd if="$1" bs=4 skip=13 count=1 2>/dev/null; printf '\0\0\0\0'; \
   dd if="$1" bs=2 skip=28 count=1 2>/dev/null; printf '\0\0\0\0\0\0'; \
   dd if="$1" bs=4 skip=16 count=1 2>/dev/null; printf '\0\0\0\0'; \
   dd if="$1" bs=4 skip=30 count=1 2>/dev/null; printf '\0\0\0\0'; \
   dd if="$1" bs=4 skip=44 count=1 2>/dev/null; printf '\0\0\0\0'; \
   dd if="$1" bs=4 skip=58 count=1 2>/dev/null; printf '\0\0\0\0') > "$hdr"
  g_rc=$(env -i PATH="" "$GUARD_ELF" < "$hdr" | od -An -td8 -N8 | tr -d ' \n\t')
  rm -f "$hdr"
  [ "$g_rc" = "0" ] && return 0 || return 1
}

detect_scalars() {
  tr '\n' ' ' < "$1" | awk '{
    s = $0
    last = ""
    while (match(s, /(^|[; \t])fn[ \t]+[A-Za-z0-9_]+[ \t]*\([^)]*\)[ \t]*->/)) {
      last = substr(s, RSTART, RLENGTH)
      s = substr(s, RSTART + RLENGTH)
    }
    sub(/^[^(]*\(/, "", last)
    sub(/\)[ \t]*->$/, "", last)
    gsub(/^[ \t]+|[ \t]+$/, "", last)
    if (last == "") { print 0; exit }
    print split(last, arr, ",")
  }'
}

pack_i64() {
  for v in "$@"; do
    n="$v"
    if [ "$n" -lt 0 ]; then
      b0=$(( (n + 256) & 255 ))
      printf "\\$(printf '%03o' "$b0")\\377\\377\\377\\377\\377\\377\\377"
    else
      b0=$(( n & 255 )); n=$(( n >> 8 ))
      b1=$(( n & 255 )); n=$(( n >> 8 ))
      b2=$(( n & 255 )); n=$(( n >> 8 ))
      b3=$(( n & 255 )); n=$(( n >> 8 ))
      b4=$(( n & 255 )); n=$(( n >> 8 ))
      b5=$(( n & 255 )); n=$(( n >> 8 ))
      b6=$(( n & 255 )); n=$(( n >> 8 ))
      b7=$(( n & 255 ))
      printf "\\$(printf '%03o' "$b0")\\$(printf '%03o' "$b1")\\$(printf '%03o' "$b2")\\$(printf '%03o' "$b3")\\$(printf '%03o' "$b4")\\$(printf '%03o' "$b5")\\$(printf '%03o' "$b6")\\$(printf '%03o' "$b7")"
    fi
  done
}

if [ $# -lt 1 ]; then
  echo "Usage: $0 --list | $0 <app> [i64_args...]" >&2
  exit 2
fi

TC_FP=$(sha256sum "$LAUNCHER" "$GEN_DIR"/*.elf "$GEN_DIR"/native-record-instruction-atlas.s32 | sha256sum | awk '{print $1}')

if [ "$1" = "--list" ]; then
  for d in "$APPS_DIR"/*; do
    [ -f "$d/main.gs" ] || continue
    app=$(basename "$d")
    src_h=$(sha256sum "$d/main.gs" | awk '{print $1}')
    abi_cache="$CACHE_DIR/sh_abi_$src_h.txt"
    if [ -f "$abi_cache" ]; then
      sc=$(cat "$abi_cache")
    else
      sc=$(detect_scalars "$d/main.gs")
    fi
    cas_key=$(printf '%s|%s|%s' "$TC_FP" "$src_h" "$sc" | sha256sum | awk '{print $1}')
    cas_elf="$CACHE_DIR/sh_app_$cas_key.elf"
    if [ -x "$cas_elf" ] && check_zero_libc_elf64 "$cas_elf"; then
      sz=$(stat -c%s "$cas_elf" 2>/dev/null || wc -c < "$cas_elf" | tr -d ' \n')
      printf '%s\tabi=%sq\tcas=HIT\telf=%sB\n' "$app" "$sc" "$sz"
    else
      printf '%s\tabi=%sq\tcas=MISS\n' "$app" "$sc"
    fi
  done
  exit 0
fi

APP="$1"
shift
GS_FILE="$APPS_DIR/$APP/main.gs"
[ -f "$GS_FILE" ] || { echo "ERR: app not found: $APP ($GS_FILE)" >&2; exit 2; }

TMP_IN=$(mktemp "/tmp/gs-run.XXXXXX")
trap 'rm -f "$TMP_IN" "$TMP_IN.gs"' EXIT
cp -f "$GS_FILE" "$TMP_IN.gs"
SRC_H=$(sha256sum "$TMP_IN.gs" | awk '{print $1}')
ABI_CACHE="$CACHE_DIR/sh_abi_$SRC_H.txt"
if [ -f "$ABI_CACHE" ]; then
  SCALARS=$(cat "$ABI_CACHE")
else
  SCALARS=$(detect_scalars "$TMP_IN.gs")
  mkdir -p "$CACHE_DIR"
  printf '%s\n' "$SCALARS" > "$ABI_CACHE.tmp.$$" && mv -f "$ABI_CACHE.tmp.$$" "$ABI_CACHE"
fi

CAS_KEY=$(printf '%s|%s|%s' "$TC_FP" "$SRC_H" "$SCALARS" | sha256sum | awk '{print $1}')
CAS_ELF="$CACHE_DIR/sh_app_$CAS_KEY.elf"
if [ ! -x "$CAS_ELF" ] || ! check_zero_libc_elf64 "$CAS_ELF"; then
  mkdir -p "$CACHE_DIR"
  rm -f "$CAS_ELF"
  env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$TMP_IN.gs" "$CAS_ELF.tmp.$$" --ordinal -1 --regions 0 --scalars "$SCALARS" --bool-mask 0 --scalar-result
  check_zero_libc_elf64 "$CAS_ELF.tmp.$$" || { rm -f "$CAS_ELF.tmp.$$"; echo "ERR: invalid ELF64" >&2; exit 1; }
  chmod 755 "$CAS_ELF.tmp.$$"
  mv -f "$CAS_ELF.tmp.$$" "$CAS_ELF"
fi

ARGS=""
COUNT=0
for a in "$@"; do
  [ "$COUNT" -lt "$SCALARS" ] || break
  ARGS="$ARGS $a"
  COUNT=$((COUNT + 1))
done
while [ "$COUNT" -lt "$SCALARS" ]; do
  ARGS="$ARGS 0"
  COUNT=$((COUNT + 1))
done

# shellcheck disable=SC2086
pack_i64 $ARGS > "$TMP_IN"
env -i PATH="" "$CAS_ELF" < "$TMP_IN" | od -An -td8 -N8 | tr -d ' \n\t'
printf '\n'

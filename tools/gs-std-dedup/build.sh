#!/bin/sh
# Deterministic zero-libc build script for tools/gs-std-dedup/gs_std_dedup.elf.
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$DIR/../.." && pwd)"
SRC="$DIR/gs_std_dedup.c"
OUT="$DIR/gs_std_dedup.elf"

WORK="$REPO_ROOT/.gs-cache/.build_std_dedup.$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

RT_DIR="$REPO_ROOT/selfhost-pure-gs/runtime"
as --64 "$RT_DIR/gs_rt_fs.s" -o "$WORK/gs_rt_fs.o"
as --64 "$RT_DIR/gs_rt_arena.s" -o "$WORK/gs_rt_arena.o"

CFLAGS="-ffreestanding -fno-builtin -nostdlib -static -fno-stack-protector -fno-pie -no-pie -fno-asynchronous-unwind-tables -O2 -Wall -Wextra -Werror -Wl,--build-id=none -Wl,-z,noexecstack"
# shellcheck disable=SC2086
gcc $CFLAGS "$SRC" "$WORK/gs_rt_fs.o" "$WORK/gs_rt_arena.o" -o "$WORK/a.elf"
# shellcheck disable=SC2086
gcc $CFLAGS "$SRC" "$WORK/gs_rt_fs.o" "$WORK/gs_rt_arena.o" -o "$WORK/b.elf"

H1="$(sha256sum "$WORK/a.elf" | cut -d' ' -f1)"
H2="$(sha256sum "$WORK/b.elf" | cut -d' ' -f1)"
if [ "$H1" != "$H2" ]; then
  echo "GS_STD_DEDUP_BUILD=FAIL nondeterministic h1=$H1 h2=$H2" >&2
  exit 1
fi

OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_STD_DEDUP_BUILD=FAIL missing_oracle=$OPS_ORACLE" >&2; exit 1; }
_p32() {
  _v="$1"
  printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"
}
INTERP="$(readelf -l "$WORK/a.elf" | grep -c 'INTERP' || true)"
DYN="$(readelf -S "$WORK/a.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$WORK/a.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
_res="$( { _p32 64; _p32 0; _p32 5; _p32 "$INTERP"; _p32 "$DYN"; _p32 "$NEEDED"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
set -- $_res
if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
  echo "GS_STD_DEDUP_BUILD=FAIL not_zero_libc INTERP=$INTERP DYN=$DYN NEEDED=$NEEDED" >&2
  exit 1
fi

cp "$WORK/a.elf" "$OUT"
chmod +x "$OUT"
SZ="$(wc -c < "$OUT" | tr -d ' ')"
echo "GS_STD_DEDUP_BUILD=PASS size=$SZ det=true zero_libc=1 sha256=$H1"

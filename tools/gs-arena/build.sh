#!/bin/sh
# Deterministic zero-libc pure-GS build script for tools/gs-arena/gs_arena.elf.
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$DIR/../.." && pwd)"
SRC="$DIR/gs_arena.gs"
OUT="$DIR/gs_arena.elf"
DRIVER="$REPO_ROOT/.gs-cache/cas/gs_driver_p3.elf"
[ -x "$DRIVER" ] || DRIVER="$REPO_ROOT/bootstrap/gs-seed.x86_64.elf"

[ -x "$DRIVER" ] || { echo "GS_ARENA_BUILD=FAIL missing_driver=$DRIVER" >&2; exit 1; }
[ -f "$SRC" ] || { echo "GS_ARENA_BUILD=FAIL missing_src=$SRC" >&2; exit 1; }

WORK="$REPO_ROOT/.gs-cache/.build_gs_arena.$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

"$DRIVER" --det-compile "$SRC" "$WORK/a.elf" --cli --no-isolate --regions 0 --scalars 0 >/dev/null
"$DRIVER" --det-compile "$SRC" "$WORK/b.elf" --cli --no-isolate --regions 0 --scalars 0 >/dev/null

H1="$(sha256sum "$WORK/a.elf" | cut -d' ' -f1)"
H2="$(sha256sum "$WORK/b.elf" | cut -d' ' -f1)"
if [ "$H1" != "$H2" ]; then
  echo "GS_ARENA_BUILD=FAIL nondeterministic h1=$H1 h2=$H2" >&2
  exit 1
fi

INTERP="$(readelf -l "$WORK/a.elf" | grep -c 'INTERP' || true)"
DYN="$(readelf -S "$WORK/a.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$WORK/a.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
if [ "$INTERP" != "0" ] || [ "$DYN" != "0" ] || [ "$NEEDED" != "0" ]; then
  echo "GS_ARENA_BUILD=FAIL not_zero_libc INTERP=$INTERP DYN=$DYN NEEDED=$NEEDED" >&2
  exit 1
fi

cp "$WORK/a.elf" "$OUT"
chmod +x "$OUT"
SZ="$(wc -c < "$OUT" | tr -d ' ')"
echo "GS_ARENA_BUILD=PASS size=$SZ det=true zero_libc=1 INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED sha256=$H1"

#!/bin/sh
# Zero-libc build & verification suite for std/regex & PikeVM regex engine.
# Pure-POSIX driver; zero Python/Node/libc.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
GATE="$DIR/regex_gate.elf"
CLI="$DIR/gs_regex_cli.elf"
SRC="$DIR/gs_regex_cli.c"
HDR="$DIR/gs_regex_engine.h"

# 1. Build missing ELFs if not already present
if [ ! -x "$GATE" ]; then
  "$ROOT/scripts/gs-build.sh" "$DIR/regex_gate.gs" "$GATE" --regions 0 --scalars 8 --scalar-result
fi

if [ ! -x "$CLI" ]; then
  gcc -O2 -Wall -Wextra -Werror \
    -nostdlib -fno-builtin -ffreestanding -static \
    -fno-stack-protector -fno-pie -no-pie -Wl,-e,_start \
    -o "$CLI" "$SRC"
fi

# 2. Verify zero-libc ELF64 invariants
for b in "$GATE" "$CLI"; do
  [ -x "$b" ] || { echo "MISSING_ELF=$b" >&2; exit 2; }
  i=$(readelf -l "$b" | grep -c 'INTERP' || true)
  d=$(readelf -l "$b" | grep -c 'DYNAMIC' || true)
  n=$(readelf -d "$b" | grep -c 'NEEDED' || true)
  [ "$i" -eq 0 ] && [ "$d" -eq 0 ] && [ "$n" -eq 0 ] || {
    echo "NOT_ZERO_LIBC=$b INTERP=$i DYNAMIC=$d NEEDED=$n" >&2
    exit 1
  }
done

# 3. Verify SHA256SUMS if present
if [ -r "$DIR/SHA256SUMS" ]; then
  (cd "$DIR" && sha256sum -c SHA256SUMS >/dev/null)
fi

# 4. Run built-in PikeVM selftest (core + office-mail + logistics + ReDoS + syntax errors)
"$CLI" --selftest

# 5. CLI subcommand smoke checks
"$CLI" fullmatch '^[0-9a-f]{40}$' '752f4fa7dccd8c3ed23aa43ec844f01e57f84eaf'
"$CLI" fullmatch '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' '550e8400-e29b-41d4-a716-446655440000'
"$CLI" search '\bINV-[0-9]{4}\b' 'invoice INV-2026 sent' | grep -q '^MATCH start=8 end=16 steps='
if "$CLI" fullmatch '^[0-9]{4}$' '123a'; then
  echo "CLI_NEG_CHECK=FAIL" >&2
  exit 1
fi

# 6. Exercise compiled pure-GS regex_gate.elf
# pos=0, input_len=64, states=128, groups=4, lo=0, hi=61, ch=97 ('a'), mode=1
# Expected bitmask: bol(1)+eol(0)+wb(4)+pb(8)+rb(16)+hx(32)+em(64)+ph(0)+mv(256)+op(512) = 893
PACK="$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf"
OD="$ROOT/selfhost-pure-gs/bin/gs_od_read.elf"
ENV_EXEC="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"
if [ -x "$PACK" ] && [ -x "$OD" ] && [ -x "$ENV_EXEC" ]; then
  GATE_RES=$(
    {
      "$PACK" u64 0
      "$PACK" u64 64
      "$PACK" u64 128
      "$PACK" u64 4
      "$PACK" u64 0
      "$PACK" u64 61
      "$PACK" u64 97
      "$PACK" u64 1
    } | "$ENV_EXEC" "$GATE" | "$OD" i64 | { read -r first _rest; printf '%s' "$first"; }
  )
  [ "$GATE_RES" = "893" ] || {
    echo "REGEX_GS_GATE=FAIL got=$GATE_RES expected=893" >&2
    exit 1
  }
  echo "REGEX_GS_GATE=PASS sum=$GATE_RES"
fi

echo "NATIVE_REGEX_ZERO_LIBC_SUITE=PASS"

#!/bin/sh
# Wave B zero-libc visual parity gate (0 Node.js dependencies).
set -eu

ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
SRC="$ROOT/integration/native-visual-zero-libc/gs_visual_parity.gs"
PACK="$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf"
OD="$ROOT/selfhost-pure-gs/bin/gs_od_read.elf"
ENV_EXEC="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/gs-visual-zlibc-XXXXXX")"
trap 'rm -rf "$WORK"' EXIT INT TERM
ELF="$WORK/gs_visual_parity.elf"

sh "$ROOT/scripts/gs" build "$SRC" "$ELF" --regions 0 --scalars 2 --scalar-result >/dev/null

OPS_ORACLE="$ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_VISUAL_ZERO_LIBC=FAIL reason=missing_oracle" >&2; exit 1; }
_p32() {
  _v="$1"
  printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"
}
_i="$(readelf -lW "$ELF" 2>/dev/null | grep -c 'INTERP' || true)"
_d="$(readelf -SW "$ELF" 2>/dev/null | grep -c 'DYNAMIC' || true)"
_n="$(readelf -dW "$ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
_res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
set -- $_res
if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
  echo "GS_VISUAL_ZERO_LIBC=FAIL reason=not_zero_libc INTERP=$_i DYN=$_d NEEDED=$_n" >&2
  exit 1
fi

# Case 1: 16x16 RGBA -> sig(8) + ihdr(13) + stride(1+16*4=65) + buf(1024) + sha256_padded(1024 -> 1088) = 2198
RES_16="$({ "$PACK" u64 16; "$PACK" u64 16; } | "$ENV_EXEC" "$ELF" | "$OD" i64)"
RES_16="${RES_16%% *}"
# Case 2: 320x240 RGBA -> sig(8) + ihdr(13) + stride(1+320*4=1281) + buf(307200) + sha256_padded(307200 -> 307264) = 615766
RES_320="$({ "$PACK" u64 320; "$PACK" u64 240; } | "$ENV_EXEC" "$ELF" | "$OD" i64)"
RES_320="${RES_320%% *}"

if [ "$RES_16" != "2198" ] || [ "$RES_320" != "615766" ]; then
  echo "GS_VISUAL_ZERO_LIBC=FAIL got_16=$RES_16 exp_16=2198 got_320=$RES_320 exp_320=615766" >&2
  exit 1
fi

echo "GS_VISUAL_ZERO_LIBC=PASS (elf_bytes=$("$ROOT/scripts/pure-gs/gs_fsize.elf" "$ELF") case16=$RES_16 case320=$RES_320 node_deps=0)"

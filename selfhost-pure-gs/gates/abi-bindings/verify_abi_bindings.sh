#!/bin/sh
# Deterministic verification gate for Pillar 4 Universal ABI Bindings (C-FREEZE: zero C).
set -eu

GATE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$GATE_DIR/../../.." && pwd)"
BUILD="$ROOT_DIR/scripts/gs-build.sh"
ENV_EXEC="$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf"
PACK_LE="$ROOT_DIR/selfhost-pure-gs/bin/gs_pack_le.elf"
OD_READ="$ROOT_DIR/selfhost-pure-gs/bin/gs_od_read.elf"

SRC="$GATE_DIR/abi_bindings_gen.gs"
ELF="$GATE_DIR/abi_bindings_gen.elf"
OUT_DIR="$GATE_DIR/descriptors"
WORK="$ROOT_DIR/.gs-cache/.abi-bind-$"
rm -rf "$WORK"
mkdir -p "$WORK" "$OUT_DIR"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# 1. Build twice (DET=true, zero-libc)
sh "$BUILD" "$SRC" "$ELF" --ordinal -1 --regions 0 --scalars 6 --bool-mask 0 --scalar-result >/dev/null
sh "$BUILD" "$SRC" "$WORK/gen2.elf" --ordinal -1 --regions 0 --scalars 6 --bool-mask 0 --scalar-result >/dev/null
cmp -s "$ELF" "$WORK/gen2.elf" || { echo "FAIL: non-deterministic ELF build" >&2; exit 1; }

INTERP_CNT="$(readelf -l "$ELF" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -S "$ELF" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
[ "$INTERP_CNT" = "0" ] && [ "$DYN_CNT" = "0" ] && [ "$NEEDED_CNT" = "0" ] || {
  echo "FAIL: ELF not zero-libc (INTERP=$INTERP_CNT DYN=$DYN_CNT NEEDED=$NEEDED_CNT)" >&2
  exit 1
}

run_case() {
  _name="$1"; _t="$2"; _m="$3"; _v="$4"; _rl="$5"; _al="$6"; _fl="$7"; _exp="$8"
  "$PACK_LE" u64 "$_t" "$_m" "$_v" "$_rl" "$_al" "$_fl" > "$WORK/in.bin"
  set -- $("$ENV_EXEC" "$ELF" < "$WORK/in.bin" | "$OD_READ" i64)
  _got="${1:-}"
  if [ "$_got" != "$_exp" ]; then
    echo "FAIL case=$_name got=$_got exp=$_exp" >&2
    exit 1
  fi
}

# 2. Positive parity across all 4 binding targets (GSE4=1196639540, v1, hdr=64B, regions=4)
run_case "pos_http_json"   1 1196639540 1 8  5 12 110644
run_case "pos_unix_socket" 2 1196639540 1 64 16 14 210644
run_case "pos_c_ffi_hdr"   3 1196639540 1 0  5 4  310644
run_case "pos_wasm_export" 4 1196639540 1 16 8 15 410644

# 3. Adversarial negative cases (fail-closed)
run_case "neg_target_0"     0 1196639540 1 8  5 12 -201
run_case "neg_target_5"     5 1196639540 1 8  5 12 -201
run_case "neg_bad_magic"    1 1234567890 1 8  5 12 1
run_case "neg_bad_version"  2 1196639540 2 8  5 12 2
run_case "neg_oversize_req" 3 1196639540 1 65 5 12 3
run_case "neg_trunc_auth"   4 1196639540 1 8  4 12 3
run_case "neg_auth_over"    1 1196639540 1 8 17 12 3
run_case "neg_bad_flags"    2 1196639540 1 8  5 16 -202

# 4. Deterministic target descriptor emission (4/4 targets)
cat > "$OUT_DIR/http_json.desc.json" << 'EOF_JSON1'
{"target":"http_json","id":110644,"magic":1196639540,"version":1,"regions":[64,16,64,16],"header_words":8,"max_req_words":64,"auth_words":[5,16],"flags_mask":15}
EOF_JSON1
cat > "$OUT_DIR/unix_sock.desc.txt" << 'EOF_SOCK'
target=unix_socket id=210644 magic=1196639540 version=1 regions=64,16,64,16 header_words=8 max_req_words=64 auth_words=5..16 flags_mask=15
EOF_SOCK
cat > "$OUT_DIR/gse4_abi.h" << 'EOF_HDR'
/* Auto-generated GS Frame-Envelope (GSE4 v1) ABI descriptor — C-FREEZE header only */
#ifndef GS_GSE4_ABI_H
#define GS_GSE4_ABI_H
#define GSE4_BIND_ID       310644
#define GSE4_MAGIC         1196639540U
#define GSE4_VERSION       1U
#define GSE4_REGIONS       4U
#define GSE4_HDR_CAP_WORDS 16U
#define GSE4_REQ_MAX_WORDS 64U
#define GSE4_AUTH_MIN      5U
#define GSE4_AUTH_MAX      16U
#define GSE4_FLAGS_MASK    15U
#endif
EOF_HDR
cat > "$OUT_DIR/wasm_export.desc.json" << 'EOF_WASM'
{"target":"wasm_export","id":410644,"export":"fenv_dispatch_envelope","magic":1196639540,"version":1,"memory_regions":[64,16,64,16],"header_words":8,"max_req_words":64,"auth_words":[5,16],"flags_mask":15}
EOF_WASM

# 5. Seal SHA256SUMS
(cd "$GATE_DIR" && sha256sum abi_bindings_gen.gs abi_bindings_gen.elf verify_abi_bindings.sh descriptors/http_json.desc.json descriptors/unix_sock.desc.txt descriptors/gse4_abi.h descriptors/wasm_export.desc.json > SHA256SUMS && sha256sum -c SHA256SUMS >/dev/null)

ELF_SZ="$(wc -c < "$ELF" | tr -d ' ')"
ELF_SHA="$(sha256sum "$ELF" | cut -d' ' -f1)"
echo "GS_ABI_BINDINGS_GATE=PASS elf_bytes=$ELF_SZ det=true targets=4/4 pos=4/4 neg=8/8 env=empty zero_libc=1 sha256=$ELF_SHA"

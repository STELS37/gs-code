#!/bin/sh
# Zero-Copy Frame/Slice ABI v1 Production Dual-Mode Parity Gate (Phase 2)
# Zero python / node / awk / perl / ruby / /tmp runtime dependencies.
# Compiles ALL 6 apps/pure-gs/* production kernels in BOTH:
#   1) Legacy direct scalar ABI (--regions 0 --scalars N --scalar-result)
#   2) Zero-Copy Frame ABI v1 (--regions 1 --scalars 0 --geo 64,0,0 --region-result)
#      via real `import std/frame-abi` + thin adapter wrapper.
# Verifies DET=true, zero-libc (PT_INTERP=0 PT_DYNAMIC=0 DT_NEEDED=0),
# 100% bit-exact runtime parity in `env -i PATH=""` across 3 vectors/app,
# and all 4 fail-closed error codes (1..4) including payload_len underflow/overflow.

set -eu

GATE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$GATE_DIR/../../.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"

WORK="$REPO_ROOT/.gs-cache/.frame_abi_apps_gate.$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

MAGIC=1196639793
PASS=0
TOTAL=0

emit_byte() {
  oct="$(printf '%03o' "$1")"
  printf "\\$oct"
}

emit_u64_le() {
  v="$1"
  i=0
  while [ "$i" -lt 8 ]; do
    emit_byte $((v & 255))
    v=$((v >> 8))
    i=$((i + 1))
  done
}

emit_i32_le() {
  v="$1"
  if [ "$v" -lt 0 ]; then
    v=$((4294967296 + v))
  fi
  emit_byte $((v & 255))
  emit_byte $(((v >> 8) & 255))
  emit_byte $(((v >> 16) & 255))
  emit_byte $(((v >> 24) & 255))
}

emit_i64_le() {
  v="$1"
  if [ "$v" -lt 0 ]; then
    # Two's complement for negative small ints in POSIX arithmetic
    lo=$((4294967296 + v))
    emit_byte $((lo & 255))
    emit_byte $(((lo >> 8) & 255))
    emit_byte $(((lo >> 16) & 255))
    emit_byte $(((lo >> 24) & 255))
    emit_byte 255; emit_byte 255; emit_byte 255; emit_byte 255
  else
    emit_u64_le "$v"
  fi
}

pack_scalars() {
  out="$1"
  shift
  {
    for w in "$@"; do
      emit_i64_le "$w"
    done
  } > "$out"
}

pack_frame() {
  out="$1"
  shift
  count=0
  {
    emit_u64_le 64
    for w in "$@"; do
      emit_i32_le "$w"
      count=$((count + 1))
    done
    while [ "$count" -lt 64 ]; do
      emit_i32_le 0
      count=$((count + 1))
    done
  } > "$out"
}

read_i32_word() {
  off=$(($2 * 4))
  od -An -td4 -j "$off" -N 4 "$1" | tr -d ' \t\n\r'
}

read_i64_scalar() {
  od -An -td8 -N 8 "$1" | tr -d ' \t\n\r'
}

check_zero_libc() {
  bin="$1"
  interp="$(readelf -l "$bin" 2>/dev/null | grep -c 'INTERP' || true)"
  dyn="$(readelf -S "$bin" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  needed="$(readelf -d "$bin" 2>/dev/null | grep -c 'NEEDED' || true)"
  if [ "$interp" -ne 0 ] || [ "$dyn" -ne 0 ] || [ "$needed" -ne 0 ]; then
    echo "FAIL: zero-libc check failed on $bin (INTERP=$interp DYN=$dyn NEEDED=$needed)" >&2
    exit 1
  fi
}

assert_eq() {
  label="$1"
  got="$2"
  exp="$3"
  TOTAL=$((TOTAL + 1))
  if [ "$got" != "$exp" ]; then
    echo "FAIL [$label]: got='$got' expected='$exp'" >&2
    exit 1
  fi
  PASS=$((PASS + 1))
}

# Resolve `import std/*` directives via canonical scripts/gs-build.sh --list-deps
flatten_imports() {
  in_gs="$1"
  out_gs="$2"
  dep_list="$WORK/.deps.$$.txt"
  sh "$REPO_ROOT/scripts/gs-build.sh" --list-deps "$in_gs" > "$dep_list"
  : > "$out_gs"
  while IFS= read -r dep_path; do
    [ -n "$dep_path" ] || continue
    grep -v '^import ' "$dep_path" >> "$out_gs"
    printf '\n' >> "$out_gs"
  done < "$dep_list"
  grep -v '^import ' "$in_gs" >> "$out_gs"
  printf '\n' >> "$out_gs"
  rm -f "$dep_list"
}

# Build combined dual-mode source: import std/frame-abi + app source + thin adapter
compose_frame_source() {
  app_src="$1"
  adapter_src="$2"
  out_gs="$3"
  raw_gs="$WORK/.raw_frame.$$.gs"
  {
    printf 'import std/frame-abi\n'
    cat "$app_src"
    printf '\n'
    cat "$adapter_src"
  } > "$raw_gs"
  flatten_imports "$raw_gs" "$out_gs"
  rm -f "$raw_gs"
}

verify_app() {
  app="$1"
  scalars="$2"
  adapter_file="$3"
  app_src="$REPO_ROOT/apps/pure-gs/$app/main.gs"
  adapter_src="$GATE_DIR/adapters/$adapter_file"
  sca_gs="$WORK/${app}_scalar.gs"
  comb_gs="$WORK/${app}_frame.gs"
  elf_sca="$WORK/${app}_scalar.elf"
  elf_frm="$WORK/${app}_frame.elf"
  elf_frm2="$WORK/${app}_frame_b2.elf"

  flatten_imports "$app_src" "$sca_gs"
  compose_frame_source "$app_src" "$adapter_src" "$comb_gs"

  sh "$COMPILER" "$sca_gs" "$elf_sca" --ordinal -1 --regions 0 --scalars "$scalars" --scalar-result >/dev/null
  sh "$COMPILER" "$comb_gs" "$elf_frm" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --region-result >/dev/null
  sh "$COMPILER" "$comb_gs" "$elf_frm2" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --region-result >/dev/null

  h1="$(sha256sum "$elf_frm" | cut -d' ' -f1)"
  h2="$(sha256sum "$elf_frm2" | cut -d' ' -f1)"
  assert_eq "${app}_det" "$h1" "$h2"
  check_zero_libc "$elf_frm"

  # Vector 1: all zeros (0..0)
  z_args=""
  i=0
  while [ "$i" -lt "$scalars" ]; do z_args="$z_args 0"; i=$((i + 1)); done
  # shellcheck disable=SC2086
  pack_scalars "$WORK/${app}_z.s" $z_args
  # shellcheck disable=SC2086
  pack_frame "$WORK/${app}_z.f" "$MAGIC" 1 1 "$scalars" $z_args
  env -i PATH="" "$elf_sca" < "$WORK/${app}_z.s" > "$WORK/${app}_z.sout"
  env -i PATH="" "$elf_frm" < "$WORK/${app}_z.f" > "$WORK/${app}_z.fout"
  s_z="$(read_i64_scalar "$WORK/${app}_z.sout")"
  assert_eq "${app}_z_magic" "$(read_i32_word "$WORK/${app}_z.fout" 0)" "$MAGIC"
  assert_eq "${app}_z_status" "$(read_i32_word "$WORK/${app}_z.fout" 1)" "0"
  assert_eq "${app}_z_outlen" "$(read_i32_word "$WORK/${app}_z.fout" 2)" "1"
  assert_eq "${app}_z_parity" "$(read_i32_word "$WORK/${app}_z.fout" 4)" "$s_z"

  # Vector 2: 1..N
  nz_args=""
  i=1
  while [ "$i" -le "$scalars" ]; do nz_args="$nz_args $i"; i=$((i + 1)); done
  # shellcheck disable=SC2086
  pack_scalars "$WORK/${app}_nz.s" $nz_args
  # shellcheck disable=SC2086
  pack_frame "$WORK/${app}_nz.f" "$MAGIC" 1 1 "$scalars" $nz_args
  env -i PATH="" "$elf_sca" < "$WORK/${app}_nz.s" > "$WORK/${app}_nz.sout"
  env -i PATH="" "$elf_frm" < "$WORK/${app}_nz.f" > "$WORK/${app}_nz.fout"
  s_nz="$(read_i64_scalar "$WORK/${app}_nz.sout")"
  assert_eq "${app}_nz_status" "$(read_i32_word "$WORK/${app}_nz.fout" 1)" "0"
  assert_eq "${app}_nz_parity" "$(read_i32_word "$WORK/${app}_nz.fout" 4)" "$s_nz"

  # Vector 3: mixed deterministic probe (i*7 + 3)
  mx_args=""
  i=0
  while [ "$i" -lt "$scalars" ]; do mx_args="$mx_args $((i * 7 + 3))"; i=$((i + 1)); done
  # shellcheck disable=SC2086
  pack_scalars "$WORK/${app}_mx.s" $mx_args
  # shellcheck disable=SC2086
  pack_frame "$WORK/${app}_mx.f" "$MAGIC" 1 1 "$scalars" $mx_args
  env -i PATH="" "$elf_sca" < "$WORK/${app}_mx.s" > "$WORK/${app}_mx.sout"
  env -i PATH="" "$elf_frm" < "$WORK/${app}_mx.f" > "$WORK/${app}_mx.fout"
  s_mx="$(read_i64_scalar "$WORK/${app}_mx.sout")"
  assert_eq "${app}_mx_status" "$(read_i32_word "$WORK/${app}_mx.fout" 1)" "0"
  assert_eq "${app}_mx_parity" "$(read_i32_word "$WORK/${app}_mx.fout" 4)" "$s_mx"

  # Fail-closed checks: BAD_MAGIC(1), BAD_VER(2), LEN_UNDERFLOW(3), LEN_OVERFLOW(3), BAD_OPCODE(4)
  pack_frame "$WORK/${app}_e1.f" 12345 1 1 "$scalars"
  env -i PATH="" "$elf_frm" < "$WORK/${app}_e1.f" > "$WORK/${app}_e1.out"
  assert_eq "${app}_err_magic" "$(read_i32_word "$WORK/${app}_e1.out" 1)" "1"

  pack_frame "$WORK/${app}_e2.f" "$MAGIC" 2 1 "$scalars"
  env -i PATH="" "$elf_frm" < "$WORK/${app}_e2.f" > "$WORK/${app}_e2.out"
  assert_eq "${app}_err_ver" "$(read_i32_word "$WORK/${app}_e2.out" 1)" "2"

  pack_frame "$WORK/${app}_e3a.f" "$MAGIC" 1 1 $((scalars - 1))
  env -i PATH="" "$elf_frm" < "$WORK/${app}_e3a.f" > "$WORK/${app}_e3a.out"
  assert_eq "${app}_err_len_lo" "$(read_i32_word "$WORK/${app}_e3a.out" 1)" "3"

  pack_frame "$WORK/${app}_e3b.f" "$MAGIC" 1 1 61
  env -i PATH="" "$elf_frm" < "$WORK/${app}_e3b.f" > "$WORK/${app}_e3b.out"
  assert_eq "${app}_err_len_hi" "$(read_i32_word "$WORK/${app}_e3b.out" 1)" "3"

  pack_frame "$WORK/${app}_e4.f" "$MAGIC" 1 9 "$scalars"
  env -i PATH="" "$elf_frm" < "$WORK/${app}_e4.f" > "$WORK/${app}_e4.out"
  assert_eq "${app}_err_op" "$(read_i32_word "$WORK/${app}_e4.out" 1)" "4"

  sz_sca="$(wc -c < "$elf_sca" | tr -d ' ')"
  sz_frm="$(wc -c < "$elf_frm" | tr -d ' ')"
  echo "FRAME_ABI_APP_${app}=PASS scalars=${scalars} scalar_elf=${sz_sca}B frame_elf=${sz_frm}B z=${s_z} nz=${s_nz} mx=${s_mx} det=true zero_libc=1"
}

verify_app myvpn 15 myvpn_frame_entry.gs
verify_app greenchat 16 greenchat_frame_entry.gs
verify_app ledger 15 ledger_frame_entry.gs
verify_app slteshka 15 slteshka_frame_entry.gs
verify_app office-managers-os 8 office_managers_frame_entry.gs
verify_app tender 6 tender_frame_entry.gs

echo "GS_FRAME_ABI_APPS_GATE=PASS apps=6/6 assertions=$PASS/$TOTAL det=true zero_libc=1"

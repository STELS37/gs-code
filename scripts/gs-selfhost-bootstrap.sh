#!/bin/sh
# Zero-dependency self-hosting bootstrap verification.
# Compiles the entire 5-stage native GS compiler from src/selfhost/*.gs
# into Generation 1 and Generation 2 using ONLY scripts/gs-selfhost-compile.sh
# and the 5 zero-libc native compiler ELFs (NO Node.js, NO npm, NO Python, NO C, NO libc),
# then verifies a bit-exact fixed point (Gen 1 == Gen 2) across all 5 ELF binaries.

set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
SCRIPT_DIR="$(cd "$_sd" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
COMPILE="$SCRIPT_DIR/gs-selfhost-compile.sh"
SELFHOST_DIR="$ROOT_DIR/src/selfhost"
SEED_GEN_DIR="${GS_SELFHOST_SEED_DIR:-$ROOT_DIR/selfhost-pure-gs/gen}"

FS_OPS="$ROOT_DIR/selfhost-pure-gs/bin/gs_fs_ops.elf"
MKTEMP="$ROOT_DIR/selfhost-pure-gs/bin/gs_mktemp.elf"
WORK="$("$MKTEMP" -d "${TMPDIR:-/tmp}/gs-zero-dep-bootstrap-XXXXXX")"
trap '"$FS_OPS" rm -rf "$WORK"' EXIT

build_generation() {
  gen_name="$1"
  input_gen_dir="$2"
  out_gen_dir="$3"
  "$FS_OPS" mkdir -p "$out_gen_dir"
  "$FS_OPS" cp -f "$input_gen_dir/native-record-instruction-atlas.s32" "$out_gen_dir/native-record-instruction-atlas.s32"

  GS_SELFHOST_GEN_DIR="$input_gen_dir" "$COMPILE" \
    "$SELFHOST_DIR/source-inventory-builder.gs" \
    "$out_gen_dir/native-source-inventory-builder-linux.elf" \
    --ordinal -1 --regions 2 --scalars 2 --geo 1048576,262144,0 --region-result --zero-owned

  GS_SELFHOST_GEN_DIR="$input_gen_dir" "$COMPILE" \
    "$SELFHOST_DIR/source-inventory-resolver.gs" \
    "$out_gen_dir/native-source-inventory-resolver-linux.elf" \
    --ordinal -1 --regions 2 --scalars 8 --geo 1048576,393216,0 --region-result --zero-owned

  GS_SELFHOST_GEN_DIR="$input_gen_dir" "$COMPILE" \
    "$SELFHOST_DIR/record-projector.gs" \
    "$out_gen_dir/native-record-projector-linux.elf" \
    --ordinal -1 --regions 2 --scalars 0 --geo 1048576,760000,0 --region-result --zero-owned

  GS_SELFHOST_GEN_DIR="$input_gen_dir" "$COMPILE" \
    "$SELFHOST_DIR/record-emitter.gs" \
    "$out_gen_dir/native-record-emitter-linux.elf" \
    --ordinal -1 --regions 2 --scalars 0 --geo 2097152,1048576,0 --region-result --zero-owned

  GS_SELFHOST_GEN_DIR="$input_gen_dir" "$COMPILE" \
    "$SELFHOST_DIR/record-elf-linker.gs" \
    "$out_gen_dir/native-record-elf-linker-linux.elf" \
    --ordinal -1 --regions 2 --scalars 0 --geo 2097152,1835016,0 --region-result --zero-owned

  echo "[$gen_name] built 5/5 native ELFs"
}

build_generation "gen1" "$SEED_GEN_DIR" "$WORK/gen1"
build_generation "gen2" "$WORK/gen1" "$WORK/gen2"

STAGES="native-source-inventory-builder-linux.elf native-source-inventory-resolver-linux.elf native-record-projector-linux.elf native-record-emitter-linux.elf native-record-elf-linker-linux.elf"

for bin in $STAGES; do
  h1="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_sha256.elf" "$WORK/gen1/$bin")"
  h1="${h1%% *}"
  h2="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_sha256.elf" "$WORK/gen2/$bin")"
  h2="${h2%% *}"
  sz="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_core_util.elf" size "$WORK/gen2/$bin")"
  if [ "$h1" != "$h2" ]; then
    echo "FIXED-POINT MISMATCH for $bin: gen1=$h1 gen2=$h2" >&2
    exit 1
  fi
  echo "FIXED_POINT_OK $bin ${sz}B sha256=$h2"
done
echo "ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5"

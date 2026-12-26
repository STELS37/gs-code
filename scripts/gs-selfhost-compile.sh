#!/bin/sh
# Zero-dependency self-hosted GS compiler driver.
# Compiles a .gs source file to a standalone zero-libc, seccomp-BPF Linux x86_64 ELF
# using ONLY GS's 5-stage zero-seed native ELF compiler chain (no Node.js, no npm,
# no Python, no C compiler, no libc).
#
# Usage:
#   scripts/gs-selfhost-compile.sh <source.gs> <output.elf> [options]
# Options:
#   --ordinal <n>        0-based function ordinal (-1 = last function, default: -1)
#   --regions <n>        Number of region inputs (default: 1)
#   --scalars <n>        Number of scalar inputs (default: 0)
#   --bool-mask <n>      Bitmask of boolean scalar inputs (default: 0)
#   --geo <g0..g7>       Resolver region geometry words (up to 8, default: 32,0,0)
#   --scalar-result      Entry returns scalar i64 (default: enabled)
#   --region-result      Entry returns region buffer
#   --zero-owned         Zero-initialize owned output region
#   --no-isolate         Disable seccomp-BPF isolation
#   --dep <file.gs>      Prepend dependency module before <source.gs> (repeatable)
#   --gen-dir <dir>      Override compiler stage directory (default: .gs-cache/cas or bootstrap/stages)
#   --legacy-gen         Use legacy src/generated/ stages (backward compatibility only)

set -eu

parse_geo() {
  old_ifs="$IFS"
  IFS=','
  set -- $1
  IFS="$old_ifs"
  GEO0="${1:-32}"; GEO1="${2:-0}"; GEO2="${3:-0}"; GEO3="${4:-0}"
  GEO4="${5:-0}"; GEO5="${6:-0}"; GEO6="${7:-0}"; GEO7="${8:-0}"
}

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <source.gs> <output.elf> [--ordinal -1] [--regions 1] [--scalars 0] [--geo 32,0,0] [--scalar-result|--region-result]" >&2
  exit 2
fi

SRC="$1"
OUT="$2"
shift 2

ORDINAL=-1
REGIONS=1
REGIONS_EXPLICIT=0
SCALARS=0
BOOL_MASK=0
GEO0=32
GEO1=0
GEO2=0
GEO3=0
GEO4=0
GEO5=0
GEO6=0
GEO7=0
RESULT_SCALAR=1
ZERO_OWNED=0
ISOLATE=1
ISOLATE_EXPLICIT=0
CLI=0
CLI_EXPLICIT=0
AUTO_CLI=1
WIDE_RPC=0
SYS_FS_DIR=0
SYS_CRYPTO=0
GEN_DIR_ARG=""
DEPS=""
NL="
"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --ordinal) ORDINAL="$2"; shift 2 ;;
    --regions) REGIONS="$2"; REGIONS_EXPLICIT=1; shift 2 ;;
    --scalars) SCALARS="$2"; shift 2 ;;
    --bool-mask) BOOL_MASK="$2"; shift 2 ;;
    --geo)
      parse_geo "$2"
      shift 2
      ;;
    --scalar-result) RESULT_SCALAR=1; shift ;;
    --region-result) RESULT_SCALAR=0; shift ;;
    --zero-owned) ZERO_OWNED=1; shift ;;
    --no-isolate) ISOLATE=0; ISOLATE_EXPLICIT=1; shift ;;
    --isolate) ISOLATE=1; ISOLATE_EXPLICIT=1; shift ;;
    --cli) CLI=1; CLI_EXPLICIT=1; shift ;;
    --no-auto-cli) AUTO_CLI=0; shift ;;
    --wide-rpc) WIDE_RPC=1; shift ;;
    --sys-fs-dir) SYS_FS_DIR=1; shift ;;
    --sys-crypto) SYS_CRYPTO=1; shift ;;
    --dep)
      if [ -n "$DEPS" ]; then
        DEPS="${DEPS}${NL}$2"
      else
        DEPS="$2"
      fi
      shift 2
      ;;
    --gen-dir) GEN_DIR_ARG="$2"; shift 2 ;;
    --legacy-gen) GEN_DIR_ARG="__LEGACY__"; shift ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
SCRIPT_DIR="$(cd "$_sd" && pwd)"
if [ "$GEN_DIR_ARG" = "__LEGACY__" ]; then
  GEN_DIR="$SCRIPT_DIR/../src/generated"
elif [ -n "$GEN_DIR_ARG" ]; then
  GEN_DIR="$GEN_DIR_ARG"
else
  if [ -n "${GS_SELFHOST_GEN_DIR:-}" ]; then
    GEN_DIR="$GS_SELFHOST_GEN_DIR"
  elif [ -f "$SCRIPT_DIR/../.gs-cache/cas/native-source-inventory-builder-linux.elf" ]; then
    GEN_DIR="$SCRIPT_DIR/../.gs-cache/cas"
  elif [ -f "$SCRIPT_DIR/../bootstrap/stages/native-source-inventory-builder-linux.elf" ]; then
    GEN_DIR="$SCRIPT_DIR/../bootstrap/stages"
  else
    GEN_DIR="$SCRIPT_DIR/../bootstrap/stages"
  fi
fi

SEMANTIC_LOWER="$SCRIPT_DIR/pure-gs/gs_semantic_lower_cli.elf"
SEM_TMP_SRC=""
_hsem=0; if [ -f "$SRC" ]; then _hsem=0; _t=$(printf '\t'); while IFS= read -r _sl || [ -n "$_sl" ]; do _st="${_sl#${_sl%%[![:space:]]*}}"; case "$_st" in "enum "*|"enum${_t}"*|"machine "*|"machine${_t}"*|"topology "*|"topology${_t}"*|"law "*|"law${_t}"*|"node("*|"node${_t}"*|*" match("*|*" match ("*|*"${_t}match("*|*"::can_transition("*) _hsem=1; break ;; esac; done < "$SRC"; fi
if [ -x "$SEMANTIC_LOWER" ] && [ -f "$SRC" ] && [ "$_hsem" -eq 1 ]; then
  mkdir -p "$SCRIPT_DIR/../.gs-cache"
  SEM_TMP_SRC="$SCRIPT_DIR/../.gs-cache/.gs-selfhost-sem-$$.gs"
  trap 'rm -f "$SEM_TMP_SRC" "${KIT_TMP_SRC:-}"' EXIT HUP INT TERM
  "$SEMANTIC_LOWER" "$SRC" "$SEM_TMP_SRC"
  SRC="$SEM_TMP_SRC"
fi

# First-class Layer-2 SDK import resolution: `import std/kit` (or any std/kit module:
# arena, fs_io, exec, hash_io, json_io, args, test) expands to the canonical topological
# --dep chain, enables CLI ABI + --regions 0 + --no-isolate (unless overridden), and strips
# the virtual import lines into a PID-unique temp file with EXIT cleanup.
KIT_TMP_SRC=""
_GS_ROOT="$SCRIPT_DIR/.."
if [ -f "$SRC" ] && grep -qE '^[[:space:]]*import[[:space:]]+std/(kit|arena|fs_io|exec|hash_io|json_io|args|test)([[:space:]]|$|;)' "$SRC" 2>/dev/null; then
  mkdir -p "$_GS_ROOT/.gs-cache"
  KIT_TMP_SRC="$_GS_ROOT/.gs-cache/.gs-selfhost-kit-$$.gs"
  trap 'rm -f "${SEM_TMP_SRC:-}" "$KIT_TMP_SRC"' EXIT HUP INT TERM
  grep -vE '^[[:space:]]*import[[:space:]]+std/(kit|arena|fs_io|exec|hash_io|json_io|args|test)([[:space:]]|$|;)' "$SRC" > "$KIT_TMP_SRC"
  SRC="$KIT_TMP_SRC"
  _kit_deps=""
  _gs_abs_root="$(cd "$_GS_ROOT" 2>/dev/null && pwd || printf "%s" "$_GS_ROOT")"
  _gs_norm_deps=""
  if [ -n "$DEPS" ]; then
    _oi="$IFS"; IFS="$NL"
    for _ed in $DEPS; do
      case "$_ed" in ./*) _ep="$(printf "%s" "$_ed" | sed "s|^\./||")" ;; *) _ep="$_ed" ;; esac
      case "$_ep" in /*) _en="$_ep" ;; *) _en="$_gs_abs_root/$_ep" ;; esac
      [ -f "$_ep" ] && _en="$(cd "$(dirname "$_ep")" && pwd)/$(basename "$_ep")"
      _gs_norm_deps="$_gs_norm_deps$NL$_en"
    done
    IFS="$_oi"
  fi
  for _kd_rel in \
    "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs" \
    "std/arena.gs" \
    "std/fs_io.gs" \
    "std/exec.gs" \
    "std/hash_io.gs" \
    "std/json_io.gs" \
    "std/args.gs" \
    "std/test.gs"; do
    _kd="$_gs_abs_root/$_kd_rel"
    case "$_gs_norm_deps$NL" in
      *"$NL$_kd$NL"*) ;;
      *)
        if [ -n "$_kit_deps" ]; then
          _kit_deps="${_kit_deps}${NL}${_kd}"
        else
          _kit_deps="$_kd"
        fi
        ;;
    esac
  done
  if [ -n "$_kit_deps" ]; then
    if [ -n "$DEPS" ]; then
      DEPS="${_kit_deps}${NL}${DEPS}"
    else
      DEPS="$_kit_deps"
    fi
  fi
  if [ "$CLI_EXPLICIT" = "0" ] && [ "$AUTO_CLI" = "1" ]; then CLI=1; fi
  if [ "$REGIONS_EXPLICIT" = "0" ]; then REGIONS=0; fi
  if [ "$ISOLATE_EXPLICIT" = "0" ]; then ISOLATE=0; fi
  RESULT_SCALAR=1
fi

# Auto-CLI mode: if --cli was not explicitly passed and source declares fn main(argc, argv)
# or OS/CLI effect(...), enable CLI ABI automatically while keeping scalar frame ABI (--scalars N)
# and seccomp-BPF isolation intact (opt out via --no-auto-cli).
if [ "$CLI_EXPLICIT" = "0" ] && [ "$AUTO_CLI" = "1" ] && [ "$RESULT_SCALAR" = "1" ] && [ "$SCALARS" = "0" ] && [ -f "$SRC" ]; then
  if grep -qE '^[[:space:]]*fn[[:space:]]+main[[:space:]]*\([^)]*\bargc\b[^)]*\bargv\b' "$SRC" 2>/dev/null || \
     grep -qE '^[[:space:]]*effect[[:space:]]*\([^)]*\b(openat|read|write|close|proc|stat|execve|fork|clone|ioctl|fcntl|unlink|rename|mkdir|getdents64)\b' "$SRC" 2>/dev/null; then
    CLI=1
  fi
fi

_GS_ROOT="$SCRIPT_DIR/.."
_GS_CAS="${GS_CAS_DIR:-$_GS_ROOT/.gs-cache/cas}"
_gs_res_elf() { for _c in "$_GS_CAS/$1" "$_GS_ROOT/bootstrap/stages/$1" "$_GS_ROOT/.gs-cache/$1"; do [ -x "$_c" ] && { printf "%s\n" "$_c"; return 0; }; done; printf "%s\n" "$_GS_ROOT/bootstrap/gs-seed.x86_64.elf"; }
DRIVER_P3=$(_gs_res_elf gs_driver_p3.elf)
# Route compiles (including --dep, --region-result, and direct import std/*) through zero-libc gs_driver_p3.elf --compile.
if [ "${GS_NO_FAST_LAUNCHER:-0}" != "1" ] && [ -x "$DRIVER_P3" ]; then
  set -- "$SRC" "$OUT" --ordinal "$ORDINAL" --regions "$REGIONS" --scalars "$SCALARS" \
    --bool-mask "$BOOL_MASK" --geo "$GEO0,$GEO1,$GEO2,$GEO3,$GEO4,$GEO5,$GEO6,$GEO7"
  if [ "$RESULT_SCALAR" = "1" ]; then set -- "$@" --scalar-result; else set -- "$@" --region-result; fi
  if [ "$ZERO_OWNED" = "1" ]; then set -- "$@" --zero-owned; fi
  if [ "$ISOLATE" = "0" ]; then set -- "$@" --no-isolate; fi
  if [ "$CLI" = "1" ]; then set -- "$@" --cli; fi
  if [ "$WIDE_RPC" = "1" ]; then set -- "$@" --wide-rpc; fi
  if [ "$SYS_FS_DIR" = "1" ]; then set -- "$@" --sys-fs-dir; fi
  if [ "$SYS_CRYPTO" = "1" ]; then set -- "$@" --sys-crypto; fi
  if [ -n "$DEPS" ]; then
    old_ifs="$IFS"
    IFS="$NL"
    for _dep in $DEPS; do
      set -- "$@" --dep "$_dep"
    done
    IFS="$old_ifs"
  fi
  if [ -n "$SEM_TMP_SRC" ] || [ -n "$KIT_TMP_SRC" ]; then
    GS_SELFHOST_GEN_DIR="$GEN_DIR" "$DRIVER_P3" --compile "$@"
    exit $?
  fi
  GS_SELFHOST_GEN_DIR="$GEN_DIR" exec "$DRIVER_P3" --compile "$@"
fi

BUILDER="$GEN_DIR/native-source-inventory-builder-linux.elf"
RESOLVER="$GEN_DIR/native-source-inventory-resolver-linux.elf"
PROJECTOR="$GEN_DIR/native-record-projector-linux.elf"
EMITTER="$GEN_DIR/native-record-emitter-linux.elf"
LINKER="$GEN_DIR/native-record-elf-linker-linux.elf"
ATLAS="$GEN_DIR/native-record-instruction-atlas.s32"
_gs_res_helper() {
  _h="$1"
  for _hc in "$SCRIPT_DIR/../.gs-cache/cas/$_h" "$SCRIPT_DIR/../bootstrap/stages/$_h"; do
    if [ -x "$_hc" ]; then
      printf '%s\n' "$_hc"
      return 0
    fi
  done
  printf '\n'
}
U8_TO_I32="$(_gs_res_helper gs_u8_to_i32le.elf)"
U32_TO_U8="$(_gs_res_helper gs_u32le_to_u8.elf)"
OD_READ="$(_gs_res_helper gs_od_read.elf)"
PACK_LE="$(_gs_res_helper gs_pack_le.elf)"
ENV_EXEC="$(_gs_res_helper gs_env_exec.elf)"

for f in "$BUILDER" "$RESOLVER" "$PROJECTOR" "$EMITTER" "$LINKER" "$ATLAS" "$SRC"; do
  if [ ! -f "$f" ]; then
    echo "GS_ERR|E_MISSING_FILE|$f|check_path_or_run_bootstrap" >&2
    echo "Missing required file: $f" >&2
    exit 1
  fi
done

if [ -n "$DEPS" ]; then
  old_ifs="$IFS"
  IFS="$NL"
  for dep in $DEPS; do
    if [ ! -f "$dep" ]; then
      IFS="$old_ifs"
      echo "GS_ERR|E_MISSING_DEP|$dep|verify_dep_path_or_gs_build" >&2
      echo "Missing required dependency file: $dep" >&2
      exit 1
    fi
  done
  IFS="$old_ifs"
fi

FS_OPS="$(_gs_res_helper gs_fs_ops.elf)"
MKTEMP="$(_gs_res_helper gs_mktemp.elf)"
CORE_UTIL="$(_gs_res_helper gs_core_util.elf)"
gs_rm_rf() { if [ -n "$FS_OPS" ]; then "$FS_OPS" rm -rf "$@"; else rm -rf "$@"; fi; }
gs_chmod() { if [ -n "$FS_OPS" ]; then "$FS_OPS" chmod "$@"; else chmod "$@"; fi; }
gs_mktemp_d() { if [ -n "$MKTEMP" ]; then "$MKTEMP" -d "$@"; else mktemp -d "$@"; fi; }
gs_env_exec() { if [ -n "$ENV_EXEC" ]; then "$ENV_EXEC" "$@"; else env -i PATH="" "$@"; fi; }
gs_cat() { if [ -n "$CORE_UTIL" ]; then "$CORE_UTIL" cat "$@"; else cat "$@"; fi; }
gs_dd() { if [ -n "$CORE_UTIL" ]; then "$CORE_UTIL" dd "$@"; else dd "$@"; fi; }
gs_u8_to_i32() {
  if [ -n "$U8_TO_I32" ]; then
    gs_env_exec "$U8_TO_I32"
  else
    python3 -c 'import sys,struct; d=sys.stdin.buffer.read(); sys.stdout.buffer.write(struct.pack("<%di"%len(d),*d))'
  fi
}
gs_u32_to_u8() {
  if [ -n "$U32_TO_U8" ]; then
    gs_env_exec "$U32_TO_U8"
  else
    python3 -c 'import sys,struct; d=sys.stdin.buffer.read(); n=len(d)//4; sys.stdout.buffer.write(bytes(struct.unpack("<%di"%n,d[:n*4])))'
  fi
}
WORK="$(gs_mktemp_d "${TMPDIR:-/tmp}/gs-selfhost-XXXXXX")"
trap 'gs_rm_rf "$WORK"' EXIT

u64le() {
  if [ -n "$PACK_LE" ]; then
    "$PACK_LE" u64 "$1"
  else
    _pv=$(( $1 ))
    _fmt=$(printf '\\%03o\\%03o\\%03o\\%03o\\%03o\\%03o\\%03o\\%03o' \
      $(( _pv & 255 )) $(( (_pv >> 8) & 255 )) $(( (_pv >> 16) & 255 )) $(( (_pv >> 24) & 255 )) \
      $(( (_pv >> 32) & 255 )) $(( (_pv >> 40) & 255 )) $(( (_pv >> 48) & 255 )) $(( (_pv >> 56) & 255 )))
    printf "$_fmt"
  fi
}

i32le() {
  if [ -n "$PACK_LE" ]; then
    "$PACK_LE" i32 "$1"
  else
    _pv=$(( $1 ))
    _fmt=$(printf '\\%03o\\%03o\\%03o\\%03o' \
      $(( _pv & 255 )) $(( (_pv >> 8) & 255 )) $(( (_pv >> 16) & 255 )) $(( (_pv >> 24) & 255 )))
    printf "$_fmt"
  fi
}

file_size() {
  if [ -n "$CORE_UTIL" ]; then
    printf "%s\n" "$("$CORE_UTIL" size "$1")"
  else
    wc -c < "$1" | tr -d ' \n'
    printf '\n'
  fi
}

read_i32() {
  file="$1"
  word_idx="$2"
  if [ -n "$OD_READ" ]; then
    set -- $("$OD_READ" i32 "$file" "$(( word_idx * 4 ))")
    printf '%s' "$1"
  else
    od -An -v -td4 -j "$(( word_idx * 4 ))" -N 4 "$file" | tr -d ' \n'
  fi
}

# Stage 1: native-source-inventory-builder-linux.elf
S1_SRC="$SRC"
if [ -n "$DEPS" ]; then
  S1_SRC="$WORK/bundle.gs"
  : > "$S1_SRC"
  old_ifs="$IFS"
  IFS="$NL"
  for dep in $DEPS; do
    gs_cat "$dep" >> "$S1_SRC"
    printf '\n' >> "$S1_SRC"
  done
  IFS="$old_ifs"
  gs_cat "$SRC" >> "$S1_SRC"
fi
SRC_LEN="$(file_size "$S1_SRC")"
{
  u64le 1048576
  u64le "$SRC_LEN"
  u64le "$SRC_LEN"
  u64le "$ORDINAL"
  gs_u8_to_i32 < "$S1_SRC"
} > "$WORK/s1.in"

gs_env_exec "$BUILDER" < "$WORK/s1.in" > "$WORK/s1.out"
S1_STATUS="$(read_i32 "$WORK/s1.out" 0)"
S1_LEN="$(read_i32 "$WORK/s1.out" 1)"
if [ "$S1_STATUS" != "1" ] || [ "$S1_LEN" -le 0 ]; then
  echo "GS_ERR|E_S1_PARSE|$SRC:1:1|check_syntax_or_strip_imports_via_gs_build" >&2
  echo "Stage 1 (builder) failed: status=$S1_STATUS len=$S1_LEN" >&2
  exit 1
fi
gs_dd if="$WORK/s1.out" of="$WORK/inv.s32" bs=4 skip=2048 count="$S1_LEN" status=none

# Stage 2: native-source-inventory-resolver-linux.elf
{
  u64le 1048576
  u64le "$S1_LEN"
  u64le "$GEO0"
  u64le "$GEO1"
  u64le "$GEO2"
  u64le "$GEO3"
  u64le "$GEO4"
  u64le "$GEO5"
  u64le "$GEO6"
  u64le "$GEO7"
  gs_cat "$WORK/inv.s32"
} > "$WORK/s2.in"

gs_env_exec "$RESOLVER" < "$WORK/s2.in" > "$WORK/s2.out"
S2_STATUS="$(read_i32 "$WORK/s2.out" 0)"
S2_LEN="$(read_i32 "$WORK/s2.out" 1)"
if [ "$S2_STATUS" != "1" ] || [ "$S2_LEN" -le 0 ] || [ "$S2_LEN" -gt 760000 ]; then
  echo "GS_ERR|E_S2_RESOLVE|$SRC:1:1|check_undefined_symbols_or_geo_args" >&2
  echo "Stage 2 (resolver) failed: status=$S2_STATUS len=$S2_LEN" >&2
  exit 1
fi

# Stage 3: native-record-projector-linux.elf
{
  u64le 1048576
  u64le 760000
  gs_dd if="$WORK/s2.out" bs=4 skip=2048 count="$S2_LEN" status=none
  gs_dd if=/dev/zero bs=4 count=$(( 760000 - S2_LEN )) status=none
} > "$WORK/s3.in"

gs_env_exec "$PROJECTOR" < "$WORK/s3.in" > "$WORK/s3.out"
S3_MAGIC="$(read_i32 "$WORK/s3.out" 11004)"
S3_N="$(read_i32 "$WORK/s3.out" 11005)"
S3_EFF=$(( $(read_i32 "$WORK/s3.out" 11007) >> 12 ))
if [ "$S3_MAGIC" != "91001" ] || [ "$S3_N" -le 0 ]; then
  echo "GS_ERR|E_S3_PROJECT|$SRC:1:1|check_ast_span_or_ir_capacity" >&2
  echo "Stage 3 (projector) failed: magic=$S3_MAGIC n=$S3_N" >&2
  exit 1
fi
IR_WORDS=$(( 4 + 5 * S3_N ))
gs_dd if="$WORK/s3.out" of="$WORK/ir.s32" bs=4 skip=11004 count="$IR_WORDS" status=none

# Stage 4: native-record-emitter-linux.elf
S2_N="$(read_i32 "$WORK/s2.out" 2049)"
S2_F="$(read_i32 "$WORK/s2.out" 2050)"
S2_MODE="$(read_i32 "$WORK/s2.out" 2052)"
S2_EXT=0
if [ "$S2_MODE" -lt -3 ] && [ "$S2_MODE" -gt -1000 ]; then
  S2_EXT=5
fi
S2_LN=$(( 9 + 26 * S2_N + 44 * S2_F + S2_EXT ))
S2_PL=$(( S2_LEN - S2_LN ))
if [ "$S2_PL" -gt 0 ]; then
  gs_dd if="$WORK/s2.out" of="$WORK/pool.s32" bs=4 skip=$(( 2048 + S2_LN )) count="$S2_PL" status=none
  gs_cat "$WORK/ir.s32" "$ATLAS" "$WORK/pool.s32" > "$WORK/loan.s32"
else
  gs_cat "$WORK/ir.s32" "$ATLAS" > "$WORK/loan.s32"
fi
LOAN_BYTES="$(file_size "$WORK/loan.s32")"
LOAN_WORDS=$(( LOAN_BYTES / 4 ))
{
  u64le 2097152
  u64le "$LOAN_WORDS"
  gs_cat "$WORK/loan.s32"
} > "$WORK/s4.in"

gs_env_exec "$EMITTER" < "$WORK/s4.in" > "$WORK/s4.out"
S4_STATUS="$(read_i32 "$WORK/s4.out" 0)"
S4_LEN="$(read_i32 "$WORK/s4.out" 1)"
S4_OFF="$(read_i32 "$WORK/s4.out" 2)"
S4_OK="$(read_i32 "$WORK/s4.out" 3)"
if [ "$S4_STATUS" != "1" ] || [ "$S4_OK" != "1" ] || [ "$S4_LEN" -le 0 ]; then
  echo "GS_ERR|E_S4_EMIT|$SRC:1:1|check_emitter_constraints_or_opcode" >&2
  echo "Stage 4 (emitter) failed: status=$S4_STATUS ok=$S4_OK len=$S4_LEN" >&2
  exit 1
fi
gs_dd if="$WORK/s4.out" of="$WORK/machine.s32" bs=4 skip=262144 count="$S4_LEN" status=none

# Stage 5: native-record-elf-linker-linux.elf
FLAGS=$(( (ZERO_OWNED * 1) + (RESULT_SCALAR * 2) + (ISOLATE * 4) + (CLI * 256) ))
PAYLOAD_WORDS=$(( 8 + S4_LEN ))
{
  u64le 2097152
  u64le "$PAYLOAD_WORDS"
  i32le 92001
  i32le "$S4_LEN"
  i32le "$S4_OFF"
  i32le "$REGIONS"
  i32le "$SCALARS"
  i32le "$BOOL_MASK"
  i32le "$FLAGS"
  i32le "${S3_EFF:-0}"
  gs_cat "$WORK/machine.s32"
} > "$WORK/s5.in"

gs_env_exec "$LINKER" < "$WORK/s5.in" > "$WORK/s5.out"
S5_STATUS="$(read_i32 "$WORK/s5.out" 0)"
S5_ELFLEN="$(read_i32 "$WORK/s5.out" 1)"
if [ "$S5_STATUS" != "1" ] || [ "$S5_ELFLEN" -le 176 ]; then
  echo "GS_ERR|E_S5_LINK|$SRC:1:1|check_elf_layout_or_entry_flags" >&2
  echo "Stage 5 (linker) failed: status=$S5_STATUS elfLen=$S5_ELFLEN" >&2
  exit 1
fi

gs_dd if="$WORK/s5.out" bs=1 skip=256 count=$(( S5_ELFLEN * 4 )) status=none \
  | gs_u32_to_u8 > "$OUT"
# S5 may omit trailing zero words; zero-pad to declared S5_ELFLEN to match gs_launcher_p2.elf and ph[0].p_filesz.
_OUT_BYTES="$(file_size "$OUT")"
if [ "$_OUT_BYTES" -lt "$S5_ELFLEN" ]; then
  gs_dd if=/dev/zero bs=1 count=$(( S5_ELFLEN - _OUT_BYTES )) status=none >> "$OUT"
elif [ "$_OUT_BYTES" -gt "$S5_ELFLEN" ]; then
  echo "GS_ERR|E_S5_LINK|$SRC:1:1|s5_output_length_exceeds_declared_elflen" >&2
  echo "Stage 5 (linker) output overflow: got=$_OUT_BYTES expected=$S5_ELFLEN" >&2
  exit 1
fi
gs_chmod 700 "$OUT"

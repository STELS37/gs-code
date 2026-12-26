#!/bin/sh
# Content-addressed incremental build driver for GS Code's 5-stage compiler (S1..S5).
# Pure POSIX sh; uses zero-libc Pure-GS utilities (gs_sha256.elf, gs_env_exec.elf,
# gs_u8_to_i32le.elf, gs_u32le_to_u8.elf, gs_od_read.elf, gs_pack_le.elf, gs_fs_ops.elf,
# gs_mktemp.elf, gs_core_util.elf) with automatic sha256sum fallback for hashing.
#
# Caches every stage artifact by chained SHA-256 content key:
#   S1 (builder)   -> inv.s32
#   S2 (resolver)  -> s2.out
#   S3 (projector) -> ir.s32
#   S4 (emitter)   -> machine.s32 + (len, off)
#   S5 (linker)    -> final zero-libc ELF64 binary
#
# Usage:
#   scripts/gs-incremental-build.sh <source.gs> <output.elf> [options]
# Options:
#   --cache-dir <dir>    CAS root directory (default: ${GS_CACHE_DIR:-/tmp/gs-inc-cache})
#   --force-cold         Ignore cached reads, still populate cache entries
#   --no-cache           Disable cache reads and writes
#   --metrics            Print per-stage HIT/MISS and timing summary to stderr
#   --resolve-imports    Resolve `import std/<name>` / local imports via scripts/gs-build.sh --list-deps
#   --ordinal <n>        0-based function ordinal (-1 = last function, default: -1)
#   --regions <n>        Number of region inputs (default: 1)
#   --scalars <n>        Number of scalar inputs (default: 0)
#   --bool-mask <n>      Bitmask of boolean scalar inputs (default: 0)
#   --geo <g0..g7>       Resolver region geometry words (default: 32,0,0)
#   --scalar-result      Entry returns scalar i64 (default: enabled)
#   --region-result      Entry returns region buffer
#   --zero-owned         Zero-initialize owned output region
#   --no-isolate         Disable seccomp-BPF isolation
#   --dep <file.gs>      Prepend dependency module before <source.gs> (repeatable)
#   --gen-dir <dir>      Override compiler stage directory (default: selfhost-pure-gs/gen)
#   --legacy-gen         Use legacy src/generated/ stages

set -eu

parse_geo() {
  old_ifs="$IFS"
  IFS=','
  set -- $1
  IFS="$old_ifs"
  GEO0="${1:-32}"; GEO1="${2:-0}"; GEO2="${3:-0}"; GEO3="${4:-0}"
  GEO4="${5:-0}"; GEO5="${6:-0}"; GEO6="${7:-0}"; GEO7="${8:-0}"
}

now_ms() {
  _t="$(date +%s%3N 2>/dev/null || true)"
  case "$_t" in
    ''|*[!0-9]*)
      _s="$(date +%s)"
      printf '%s000\n' "$_s"
      ;;
    *)
      printf '%s\n' "$_t"
      ;;
  esac
}

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <source.gs> <output.elf> [--cache-dir <dir>] [--metrics] [--resolve-imports] [compiler opts...]" >&2
  exit 2
fi

SRC="$1"
OUT="$2"
shift 2

ORDINAL=-1
REGIONS=1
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
GEN_DIR_ARG=""
DEPS=""
CACHE_DIR="${GS_CACHE_DIR:-/tmp/gs-inc-cache}"
FORCE_COLD=0
NO_CACHE=0
SHOW_METRICS=0
RESOLVE_IMPORTS=0
MANIFEST_PATH=""
CAP_MASK=0
CAP_LIST=""
NL="
"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --cache-dir) CACHE_DIR="$2"; shift 2 ;;
    --force-cold) FORCE_COLD=1; shift ;;
    --no-cache) NO_CACHE=1; shift ;;
    --metrics) SHOW_METRICS=1; shift ;;
    --resolve-imports) RESOLVE_IMPORTS=1; shift ;;
    --manifest) MANIFEST_PATH="$2"; shift 2 ;;
    --ordinal) ORDINAL="$2"; shift 2 ;;
    --regions) REGIONS="$2"; shift 2 ;;
    --scalars) SCALARS="$2"; shift 2 ;;
    --bool-mask) BOOL_MASK="$2"; shift 2 ;;
    --geo) parse_geo "$2"; shift 2 ;;
    --scalar-result) RESULT_SCALAR=1; shift ;;
    --region-result) RESULT_SCALAR=0; shift ;;
    --zero-owned) ZERO_OWNED=1; shift ;;
    --no-isolate) ISOLATE=0; shift ;;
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
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
if [ "$GEN_DIR_ARG" = "__LEGACY__" ]; then
  GEN_DIR="$ROOT_DIR/src/generated"
elif [ -n "$GEN_DIR_ARG" ]; then
  GEN_DIR="$GEN_DIR_ARG"
else
  GEN_DIR="${GS_SELFHOST_GEN_DIR:-$ROOT_DIR/selfhost-pure-gs/gen}"
fi

BUILDER="$GEN_DIR/native-source-inventory-builder-linux.elf"
RESOLVER="$GEN_DIR/native-source-inventory-resolver-linux.elf"
PROJECTOR="$GEN_DIR/native-record-projector-linux.elf"
EMITTER="$GEN_DIR/native-record-emitter-linux.elf"
LINKER="$GEN_DIR/native-record-elf-linker-linux.elf"
ATLAS="$GEN_DIR/native-record-instruction-atlas.s32"

BIN_DIR="$ROOT_DIR/selfhost-pure-gs/bin"
U8_TO_I32="$BIN_DIR/gs_u8_to_i32le.elf"
U32_TO_U8="$BIN_DIR/gs_u32le_to_u8.elf"
OD_READ="$BIN_DIR/gs_od_read.elf"
PACK_LE="$BIN_DIR/gs_pack_le.elf"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
FS_OPS="$BIN_DIR/gs_fs_ops.elf"
MKTEMP="$BIN_DIR/gs_mktemp.elf"
CORE_UTIL="$BIN_DIR/gs_core_util.elf"
GS_SHA256="$BIN_DIR/gs_sha256.elf"

for f in "$BUILDER" "$RESOLVER" "$PROJECTOR" "$EMITTER" "$LINKER" "$ATLAS" "$U8_TO_I32" "$U32_TO_U8" "$OD_READ" "$PACK_LE" "$ENV_EXEC" "$FS_OPS" "$MKTEMP" "$CORE_UTIL" "$GS_SHA256" "$SRC"; do
  if [ ! -f "$f" ]; then
    echo "Missing required file: $f" >&2
    exit 1
  fi
done

_sha256_check() {
  _d="${1%% *}"
  case "$_d" in
    ''|*[!0-9a-fA-F]*) echo "FATAL: invalid sha256 digest: '$_d'" >&2; exit 1 ;;
  esac
  if [ "${#_d}" -ne 64 ]; then
    echo "FATAL: unexpected sha256 digest length (${#_d}): '$_d'" >&2
    exit 1
  fi
  printf '%s\n' "$_d"
}
HASH_BACKEND="gs_sha256.elf"
sha256_file() { _h="$("$ENV_EXEC" "$GS_SHA256" "$1")"; _sha256_check "$_h"; }
sha256_stdin() { _h="$("$ENV_EXEC" "$GS_SHA256")"; _sha256_check "$_h"; }

u64le() { "$PACK_LE" u64 "$1"; }
i32le() { "$PACK_LE" i32 "$1"; }
file_size() { printf '%s\n' "$("$CORE_UTIL" size "$1")"; }
read_i32() {
  _f="$1"
  _w="$2"
  set -- $("$OD_READ" i32 "$_f" "$(( _w * 4 ))")
  printf '%s' "$1"
}

if [ "$NO_CACHE" -eq 0 ]; then
  mkdir -p "$CACHE_DIR/s1" "$CACHE_DIR/s2" "$CACHE_DIR/s3" "$CACHE_DIR/s4" "$CACHE_DIR/s5" "$CACHE_DIR/mod" "$CACHE_DIR/sym"
fi

WORK="$("$MKTEMP" -d "${TMPDIR:-/tmp}/gs-inc-XXXXXX")"
trap '"$FS_OPS" rm -rf "$WORK"' EXIT

T_TOTAL_START="$(now_ms)"

# Optional fail-closed manifest capability gate (`--manifest <path>`)
if [ -n "$MANIFEST_PATH" ]; then
  if [ ! -f "$MANIFEST_PATH" ]; then
    echo "GS_CAP_MANIFEST_GATE=FAIL reason=missing_manifest path=$MANIFEST_PATH" >&2
    exit 1
  fi
  _in_caps=0
  CAP_LIST=""
  while IFS= read -r _line || [ -n "$_line" ]; do
    if [ "$_in_caps" -eq 0 ]; then
      case "$_line" in
        *'"caps"'*:*) _in_caps=1 ;;
        *) continue ;;
      esac
    fi
    _rest="$_line"
    while :; do
      case "$_rest" in
        *'"'*'"'*)
          _after="${_rest#*\"}"
          _tok="${_after%%\"*}"
          _rest="${_after#*\"}"
          if [ "$_tok" != "caps" ] && [ -n "$_tok" ]; then
            if [ -n "$CAP_LIST" ]; then
              CAP_LIST="${CAP_LIST}
${_tok}"
            else
              CAP_LIST="$_tok"
            fi
          fi
          ;;
        *) break ;;
      esac
    done
    case "$_line" in
      *']'*) break ;;
    esac
  done < "$MANIFEST_PATH"
  if [ -z "$CAP_LIST" ]; then
    echo "GS_CAP_MANIFEST_GATE=FAIL reason=empty_or_missing_caps manifest=$MANIFEST_PATH" >&2
    exit 1
  fi
  CAP_MASK=0
  for _cap in $CAP_LIST; do
    case "$_cap" in
      cap:pure) ;;
      cap:event-loop) CAP_MASK=$(( CAP_MASK | 1 )) ;;
      cap:net-tcp)    CAP_MASK=$(( CAP_MASK | 2 )) ;;
      cap:net-unix)   CAP_MASK=$(( CAP_MASK | 4 )) ;;
      cap:mmap-kv)    CAP_MASK=$(( CAP_MASK | 8 )) ;;
      cap:http1)      CAP_MASK=$(( CAP_MASK | 16 )) ;;
      *)
        echo "GS_CAP_MANIFEST_GATE=FAIL reason=forbidden_or_unknown_cap cap=$_cap manifest=$MANIFEST_PATH" >&2
        exit 1
        ;;
    esac
  done
  POLICY_GS="$ROOT_DIR/src/selfhost/cap-io-policy.gs"
  if [ ! -f "$POLICY_GS" ]; then
    echo "GS_CAP_MANIFEST_GATE=FAIL reason=missing_policy_source path=$POLICY_GS" >&2
    exit 1
  fi
  POL_SHA="$(sha256_file "$POLICY_GS")"
  POL_ELF="$CACHE_DIR/policy_${POL_SHA}.elf"
  if [ "$NO_CACHE" -eq 1 ] || [ ! -x "$POL_ELF" ]; then
    _pol_tmp="$WORK/cap-io-policy.elf"
    sh "$SCRIPT_DIR/gs-selfhost-compile.sh" "$POLICY_GS" "$_pol_tmp" --regions 0 --scalars 3 --scalar-result
    if [ "$NO_CACHE" -eq 0 ]; then
      "$FS_OPS" cp -f "$_pol_tmp" "${POL_ELF}.tmp.$$"
      "$FS_OPS" mv -f "${POL_ELF}.tmp.$$" "$POL_ELF"
      "$FS_OPS" chmod 700 "$POL_ELF"
    else
      POL_ELF="$_pol_tmp"
    fi
  fi
  # Enforce hard-deny invariants via zero-libc cap-io-policy.elf BEFORE emitting $OUT
  for _nr_arg in "59:0" "322:0" "101:0" "321:0" "165:0" "246:0" "425:0" "9:7"; do
    _nr="${_nr_arg%%:*}"
    _fl="${_nr_arg##*:}"
    { "$PACK_LE" u64 "$CAP_MASK"; "$PACK_LE" u64 "$_nr"; "$PACK_LE" u64 "$_fl"; } | "$ENV_EXEC" "$POL_ELF" > "$WORK/cap_pol.out"
    _allow_raw="$("$OD_READ" i64 < "$WORK/cap_pol.out")"
    _allow="${_allow_raw%% *}"
    if [ "$_allow" != "0" ]; then
      echo "GS_CAP_MANIFEST_GATE=FAIL reason=policy_violation mask=$CAP_MASK nr=$_nr flags=$_fl" >&2
      exit 1
    fi
  done
  if [ "$SHOW_METRICS" -eq 1 ]; then
    _caps_csv=""; while IFS= read -r _cn || [ -n "$_cn" ]; do [ -n "$_cn" ] || continue; _caps_csv="${_caps_csv:+$_caps_csv,}$_cn"; done <<EOF_CAPS
$CAP_LIST
EOF_CAPS
    echo "GS_CAP_MANIFEST_GATE=PASS mask=$CAP_MASK caps=$_caps_csv" >&2
  fi
fi

# Batch-hash toolchain + entry/deps via one gs_sha256.elf call for sub-50ms warm hits.
hash_batch() {
  "$ENV_EXEC" "$GS_SHA256" "$@"
}
SYM_STORE="$ROOT_DIR/tools/gs-symbol-store/gs-symbol-store.sh"
SYM_KERNEL="$ROOT_DIR/tools/gs-symbol-store/gs_symbol_store_kernel.elf"
_tc_stamp_file="$CACHE_DIR/.tc_stamp"
_tc_sig=""
if [ "$NO_CACHE" -eq 0 ] && [ "$FORCE_COLD" -eq 0 ]; then
  _tc_sig="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --stat-sig "$BUILDER" "$RESOLVER" "$PROJECTOR" "$EMITTER" "$LINKER" "$ATLAS" $SYM_KERNEL 2>/dev/null)"
  if [ -f "$_tc_stamp_file" ]; then
    IFS= read -r _saved_sig < "$_tc_stamp_file" || _saved_sig=""
    if [ "$_saved_sig" = "$_tc_sig" ]; then
      _TC_OUT="$({ IFS= read -r _skip || true; while IFS= read -r _tl || [ -n "$_tl" ]; do printf '%s\n' "$_tl"; done; } < "$_tc_stamp_file")"
    else
      _TC_OUT=""
    fi
  else
    _TC_OUT=""
  fi
else
  _TC_OUT=""
fi
if [ -z "$_TC_OUT" ]; then
  if [ -f "$SYM_KERNEL" ]; then
    _TC_OUT="$(hash_batch "$BUILDER" "$RESOLVER" "$PROJECTOR" "$EMITTER" "$LINKER" "$ATLAS" "$SYM_KERNEL")"
  else
    _TC_OUT="$(hash_batch "$BUILDER" "$RESOLVER" "$PROJECTOR" "$EMITTER" "$LINKER" "$ATLAS")"
  fi
  if [ "$NO_CACHE" -eq 0 ] && [ -n "$_tc_sig" ]; then
    printf '%s\n%s\n' "$_tc_sig" "$_TC_OUT" > ".tmp.$"
    mv -f ".tmp.$" "$_tc_stamp_file"
  fi
fi
_tc_i=0
H_SYM_KERNEL="none"
while IFS= read -r _tline; do
  [ -n "$_tline" ] || continue
  _th="$(_sha256_check "$_tline")"
  _tc_i=$(( _tc_i + 1 ))
  case "$_tc_i" in
    1) H_S1_BIN="$_th" ;;
    2) H_S2_BIN="$_th" ;;
    3) H_S3_BIN="$_th" ;;
    4) H_S4_BIN="$_th" ;;
    5) H_S5_BIN="$_th" ;;
    6) H_ATLAS="$_th" ;;
    7) H_SYM_KERNEL="$_th" ;;
  esac
done <<EOF
$_TC_OUT
EOF
GEO_SIG="${GEO0},${GEO1},${GEO2},${GEO3},${GEO4},${GEO5},${GEO6},${GEO7}"
FLAGS=$(( (ZERO_OWNED * 1) + (RESULT_SCALAR * 2) + (ISOLATE * 4) ))
DRIVER_P3="$BIN_DIR/gs_driver_p3.elf"
ORDER_FILE="$WORK/import_order.txt"
if [ "$RESOLVE_IMPORTS" -eq 1 ]; then
  if [ -x "$DRIVER_P3" ]; then
    GS_SELFHOST_GEN_DIR="$GEN_DIR" "$DRIVER_P3" --list-deps "$SRC" > "$ORDER_FILE"
  else
    GS_BUILD="$SCRIPT_DIR/gs-build.sh"
    [ -x "$GS_BUILD" ] || { echo "Missing executable scripts/gs-build.sh for --resolve-imports" >&2; exit 1; }
    "$GS_BUILD" --list-deps "$SRC" > "$ORDER_FILE"
  fi
fi
_fast_key=""
if [ "$NO_CACHE" -eq 0 ] && [ "$FORCE_COLD" -eq 0 ] && [ -z "$MANIFEST_PATH" ]; then
  _fast_ok=1
  _deps_sha=""
  if [ -n "$DEPS" ]; then
    _deps_sha="$(printf '%s\n' "$DEPS" | xargs -d '\n' -r "$ENV_EXEC" "$GS_SHA256" 2>/dev/null)" || _fast_ok=0
  fi
  _all_src_sha=""
  _entry_h=""
  if [ "$_fast_ok" -eq 1 ]; then
    if [ "$RESOLVE_IMPORTS" -eq 1 ] && [ -s "$ORDER_FILE" ]; then
      _all_src_sha="$( { cat "$ORDER_FILE"; printf '%s\n' "$SRC"; } | xargs -d '\n' -r "$ENV_EXEC" "$GS_SHA256" 2>/dev/null)" || _fast_ok=0
    else
      _entry_h="$(sha256_file "$SRC")"
    fi
  fi
  if [ "$_fast_ok" -eq 1 ]; then
    _fast_key="$(printf 'fast|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s\n' \
      "$H_S1_BIN" "$H_S2_BIN" "$H_S3_BIN" "$H_S4_BIN" "$H_S5_BIN" "$H_ATLAS" "$H_SYM_KERNEL" \
      "$_entry_h" "$_all_src_sha" "$DEPS" "$_deps_sha" \
      "$ORDINAL" "$REGIONS" "$SCALARS" "$BOOL_MASK" "$GEO_SIG" "$FLAGS:$CAP_MASK" | sha256_stdin)"
  _fast_file="$CACHE_DIR/s5/${_fast_key}.fast"
  if [ -f "$_fast_file" ]; then
    read -r _f_k1 _f_k2 _f_k3 _f_k4 _f_k5 _f_mc _f_sc _f_mt < "$_fast_file" || true
    if [ -n "${_f_k5:-}" ] && [ -f "$CACHE_DIR/s5/${_f_k5}.elf" ] && [ -f "$CACHE_DIR/s1/${_f_k1}.inv.s32" ] && [ -f "$CACHE_DIR/s2/${_f_k2}.s2.out" ] && [ -f "$CACHE_DIR/s3/${_f_k3}.ir.s32" ] && [ -f "$CACHE_DIR/s4/${_f_k4}.machine.s32" ]; then
      _t_s5="$(now_ms)"
      "$FS_OPS" cp -f "$CACHE_DIR/s5/${_f_k5}.elf" "$OUT"
      "$FS_OPS" chmod 700 "$OUT"
      _t_end="$(now_ms)"
      if [ "$SHOW_METRICS" -eq 1 ]; then
        _out_sz="$(file_size "$OUT")"
        echo "GS_INC_METRICS hash=$HASH_BACKEND total_ms=$(( _t_end - T_TOTAL_START )) bytes=$_out_sz mod_closure=$(printf '%.12s' "$_f_mc") sym_closure=$(printf '%.12s' "$_f_sc") sym_kernel=$(printf '%.12s' "$H_SYM_KERNEL") mod_total=$_f_mt mod_reused=$_f_mt mod_rebuilt=0 s2_key=$(printf '%.12s' "$_f_k2") s4_key=$(printf '%.12s' "$_f_k4") s1=HIT:0ms s2=HIT:0ms s3=HIT:0ms s4=HIT:0ms s5=HIT:$(( _t_end - _t_s5 ))ms" >&2
      fi
      exit 0
    fi
  fi
  fi
fi
# Build effective source bundle (optional import resolution + explicit --dep)
S1_SRC="$SRC"
if [ "$RESOLVE_IMPORTS" -eq 1 ]; then
  S1_SRC="$WORK/bundle.gs"
  : > "$S1_SRC"
  if [ -n "$DEPS" ]; then
    old_ifs="$IFS"
    IFS="$NL"
    for dep in $DEPS; do
      [ -f "$dep" ] || { IFS="$old_ifs"; echo "Missing dep: $dep" >&2; exit 1; }
      _t=$(printf '\t'); while IFS= read -r _il || [ -n "$_il" ]; do _it="${_il#${_il%%[![:space:]]*}}"; case "$_it" in "import "*|"import${_t}"*) ;; *) printf '%s\n' "$_il" ;; esac; done < "$dep" >> "$S1_SRC"
      printf '\n' >> "$S1_SRC"
    done
    IFS="$old_ifs"
  fi
  while IFS= read -r mod_path; do
    [ -n "$mod_path" ] || continue
    [ -f "$mod_path" ] || { echo "Missing imported module: $mod_path" >&2; exit 1; }
    _t=$(printf '\t'); while IFS= read -r _il || [ -n "$_il" ]; do _it="${_il#${_il%%[![:space:]]*}}"; case "$_it" in "import "*|"import${_t}"*) ;; *) printf '%s\n' "$_il" ;; esac; done < "$mod_path" >> "$S1_SRC"
    printf '\n' >> "$S1_SRC"
  done < "$ORDER_FILE"
  _t=$(printf '\t'); while IFS= read -r _il || [ -n "$_il" ]; do _it="${_il#${_il%%[![:space:]]*}}"; case "$_it" in "import "*|"import${_t}"*) ;; *) printf '%s\n' "$_il" ;; esac; done < "$SRC" >> "$S1_SRC"
  printf '\n' >> "$S1_SRC"
elif [ -n "$DEPS" ]; then
  S1_SRC="$WORK/bundle.gs"
  : > "$S1_SRC"
  old_ifs="$IFS"
  IFS="$NL"
  for dep in $DEPS; do
    [ -f "$dep" ] || { IFS="$old_ifs"; echo "Missing dep: $dep" >&2; exit 1; }
    "$CORE_UTIL" cat "$dep" >> "$S1_SRC"
    printf '\n' >> "$S1_SRC"
  done
  IFS="$old_ifs"
  "$CORE_UTIL" cat "$SRC" >> "$S1_SRC"
fi

# Lower Pillar-5 semantic constructs (enum/machine/topology/law/node/match/::can_transition)
# matching scripts/gs-selfhost-compile.sh and scripts/gs-build.sh before S1 hashing & parse.
SEMANTIC_LOWER="$SCRIPT_DIR/pure-gs/gs_semantic_lower_cli.elf"
_hsem=0; if [ -f "$S1_SRC" ]; then _hsem=0; _t=$(printf '\t'); while IFS= read -r _sl || [ -n "$_sl" ]; do _st="${_sl#${_sl%%[![:space:]]*}}"; case "$_st" in "enum "*|"enum${_t}"*|"machine "*|"machine${_t}"*|"topology "*|"topology${_t}"*|"law "*|"law${_t}"*|"node("*|"node${_t}"*|*" match("*|*" match ("*|*"${_t}match("*|*"::can_transition("*) _hsem=1; break ;; esac; done < "$S1_SRC"; fi
if [ -x "$SEMANTIC_LOWER" ] && [ -f "$S1_SRC" ] && [ "$_hsem" -eq 1 ]; then
  _sem_out="$WORK/s1_semantic_lowered.gs"
  "$SEMANTIC_LOWER" "$S1_SRC" "$_sem_out"
  S1_SRC="$_sem_out"
fi

# Atomic cache store helper
cas_store() {
  _src="$1"
  _dst="$2"
  _tmp="${_dst}.tmp.$$"
  "$FS_OPS" cp -f "$_src" "$_tmp"
  "$FS_OPS" mv -f "$_tmp" "$_dst"
}

# Stage tool hashes (content-addressed compiler identity)
# H_SYM_KERNEL computed above.

H_SRC="$(sha256_file "$S1_SRC")"
H_ENTRY_SHA="$(sha256_file "$SRC")"
MOD_CLOSURE_MANIFEST="$WORK/mod_closure.tsv"
SYM_CLOSURE_MANIFEST="$WORK/sym_closure.tsv"
SYM_CLOSURE_STABLE="$WORK/sym_closure_stable.tsv"
: > "$MOD_CLOSURE_MANIFEST"
: > "$SYM_CLOSURE_MANIFEST"
: > "$SYM_CLOSURE_STABLE"

MOD_TOTAL=0
MOD_REUSED=0
MOD_REBUILT=0

record_module() {
  _mp="$1"
  [ -f "$_mp" ] || return 0
  _msha="$(sha256_file "$_mp")"
  MOD_TOTAL=$(( MOD_TOTAL + 1 ))
  printf '%s\t%s\n' "$_mp" "$_msha" >> "$MOD_CLOSURE_MANIFEST"

  _sym_cache="$CACHE_DIR/sym/${_msha}.sym.tsv"
  _mod_meta="$CACHE_DIR/mod/${_msha}.meta"
  _sym_state="MISS"
  _scount=0
  _ssha="none"

  if [ "$NO_CACHE" -eq 0 ] && [ "$FORCE_COLD" -eq 0 ] && [ -f "$_sym_cache" ] && [ -f "$_mod_meta" ]; then
    _sym_state="HIT"
    MOD_REUSED=$(( MOD_REUSED + 1 ))
    IFS="$(printf '\t')" read -r _meta_sha _scount _ssha _meta_kern < "$_mod_meta" || true
    [ -n "$_scount" ] || _scount=0
    [ -n "$_ssha" ] || _ssha="none"
  else
    MOD_REBUILT=$(( MOD_REBUILT + 1 ))
    if [ -x "$SYM_STORE" ]; then
      _sym_tmp="$WORK/sym_${MOD_TOTAL}.tsv"
      "$SYM_STORE" index "$_mp" > "$_sym_tmp" 2>/dev/null || : > "$_sym_tmp"
      _lines=0; while IFS= read -r _sl || [ -n "$_sl" ]; do _lines=$(( _lines + 1 )); done < "$_sym_tmp"
      if [ "$_lines" -gt 1 ]; then
        _scount=$(( _lines - 1 ))
      else
        _scount=0
      fi
      _ssha="$(sha256_file "$_sym_tmp")"
      if [ "$NO_CACHE" -eq 0 ]; then
        cas_store "$_sym_tmp" "$_sym_cache"
        printf '%s\t%s\t%s\t%s\n' "$_msha" "$_scount" "$_ssha" "$H_SYM_KERNEL" > "${_mod_meta}.tmp.$$"
        "$FS_OPS" mv -f "${_mod_meta}.tmp.$$" "$_mod_meta"
      fi
    fi
  fi
  printf '%s\t%s\t%s\t%s\n' "$_mp" "$_msha" "$_ssha" "$_scount" >> "$SYM_CLOSURE_STABLE"
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$MOD_TOTAL" "$_mp" "$_msha" "$_sym_state" "$_scount" "$_ssha" >> "$SYM_CLOSURE_MANIFEST"
}

if [ "$RESOLVE_IMPORTS" -eq 1 ] && [ -f "$WORK/import_order.txt" ]; then
  while IFS= read -r _mp; do
    [ -n "$_mp" ] || continue
    record_module "$_mp"
  done < "$WORK/import_order.txt"
fi
if [ -n "$DEPS" ]; then
  old_ifs="$IFS"
  IFS="$NL"
  for _dp in $DEPS; do
    record_module "$_dp"
  done
  IFS="$old_ifs"
fi
record_module "$SRC"

H_MOD_CLOSURE="$(sha256_file "$MOD_CLOSURE_MANIFEST")"
H_SYM_CLOSURE="$(sha256_file "$SYM_CLOSURE_STABLE")"
if [ "$NO_CACHE" -eq 0 ]; then
  SYM_GRAPH_FILE="$CACHE_DIR/sym/${H_MOD_CLOSURE}.closure.tsv"
  {
    printf 'imports_closure_sha256\t%s\n' "$H_MOD_CLOSURE"
    printf 'sym_closure_sha256\t%s\n' "$H_SYM_CLOSURE"
    printf 'sym_kernel_sha256\t%s\n' "$H_SYM_KERNEL"
    printf 'idx\tpath\tmodule_sha256\tsym_state\tsym_count\tsym_sha256\n'
    "$CORE_UTIL" cat "$SYM_CLOSURE_MANIFEST"
  } > "${SYM_GRAPH_FILE}.tmp.$$"
  "$FS_OPS" mv -f "${SYM_GRAPH_FILE}.tmp.$$" "$SYM_GRAPH_FILE"
fi

# H_S1_BIN..H_ATLAS, GEO_SIG, FLAGS computed above.

# ---------------- Stage 1: Inventory Builder ----------------
T_S1_0="$(now_ms)"
K1="$(printf 's1|%s|%s|%s\n' "$H_S1_BIN" "$H_SRC" "$ORDINAL" | sha256_stdin)"
S1_CACHE_INV="$CACHE_DIR/s1/${K1}.inv.s32"
S1_CACHE_LEN="$CACHE_DIR/s1/${K1}.len"
if [ "$NO_CACHE" -eq 0 ] && [ "$FORCE_COLD" -eq 0 ] && [ -f "$S1_CACHE_INV" ] && [ -f "$S1_CACHE_LEN" ]; then
  S1_STATE="HIT"
  IFS= read -r S1_LEN < "$S1_CACHE_LEN"
  INV_PATH="$S1_CACHE_INV"
else
  S1_STATE="MISS"
  SRC_LEN="$(file_size "$S1_SRC")"
  {
    u64le 1048576
    u64le "$SRC_LEN"
    u64le "$SRC_LEN"
    u64le "$ORDINAL"
    "$ENV_EXEC" "$U8_TO_I32" < "$S1_SRC"
  } > "$WORK/s1.in"
  "$ENV_EXEC" "$BUILDER" < "$WORK/s1.in" > "$WORK/s1.out"
  S1_STATUS="$(read_i32 "$WORK/s1.out" 0)"
  S1_LEN="$(read_i32 "$WORK/s1.out" 1)"
  if [ "$S1_STATUS" != "1" ] || [ "$S1_LEN" -le 0 ]; then
    echo "Stage 1 (builder) failed: status=$S1_STATUS len=$S1_LEN" >&2
    exit 1
  fi
  "$CORE_UTIL" dd if="$WORK/s1.out" of="$WORK/inv.s32" bs=4 skip=2048 count="$S1_LEN" status=none
  INV_PATH="$WORK/inv.s32"
  if [ "$NO_CACHE" -eq 0 ]; then
    cas_store "$INV_PATH" "$S1_CACHE_INV"
    printf '%s\n' "$S1_LEN" > "$S1_CACHE_LEN.tmp.$$"
    "$FS_OPS" mv -f "$S1_CACHE_LEN.tmp.$$" "$S1_CACHE_LEN"
  fi
fi
T_S1_MS=$(( $(now_ms) - T_S1_0 ))

# ---------------- Stage 2: Inventory Resolver ----------------
T_S2_0="$(now_ms)"
K2="$(printf 's2|%s|%s|%s|%s|%s|%s\n' "$H_S2_BIN" "$H_ENTRY_SHA" "$H_MOD_CLOSURE" "$K1" "$S1_LEN" "$GEO_SIG" | sha256_stdin)"
S2_CACHE_OUT="$CACHE_DIR/s2/${K2}.s2.out"
S2_CACHE_LEN="$CACHE_DIR/s2/${K2}.len"
S2_CACHE_MOD="$CACHE_DIR/s2/${K2}.mod.tsv"
if [ "$NO_CACHE" -eq 0 ] && [ "$FORCE_COLD" -eq 0 ] && [ -f "$S2_CACHE_OUT" ] && [ -f "$S2_CACHE_LEN" ]; then
  S2_STATE="HIT"
  IFS= read -r S2_LEN < "$S2_CACHE_LEN"
  S2_OUT_PATH="$S2_CACHE_OUT"
else
  S2_STATE="MISS"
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
    "$CORE_UTIL" cat "$INV_PATH"
  } > "$WORK/s2.in"
  "$ENV_EXEC" "$RESOLVER" < "$WORK/s2.in" > "$WORK/s2.out"
  S2_STATUS="$(read_i32 "$WORK/s2.out" 0)"
  S2_LEN="$(read_i32 "$WORK/s2.out" 1)"
  if [ "$S2_STATUS" != "1" ] || [ "$S2_LEN" -le 0 ] || [ "$S2_LEN" -gt 760000 ]; then
    echo "Stage 2 (resolver) failed: status=$S2_STATUS len=$S2_LEN" >&2
    exit 1
  fi
  S2_OUT_PATH="$WORK/s2.out"
  if [ "$NO_CACHE" -eq 0 ]; then
    cas_store "$S2_OUT_PATH" "$S2_CACHE_OUT"
    printf '%s\n' "$S2_LEN" > "$S2_CACHE_LEN.tmp.$$"
    "$FS_OPS" mv -f "$S2_CACHE_LEN.tmp.$$" "$S2_CACHE_LEN"
    {
      printf 'stage\ts2\nkey\t%s\nmodule_sha256\t%s\nstage_elf_sha256\t%s\nimports_closure_sha256\t%s\nsym_closure_sha256\t%s\nsym_kernel_sha256\t%s\n' "$K2" "$H_ENTRY_SHA" "$H_S2_BIN" "$H_MOD_CLOSURE" "$H_SYM_CLOSURE" "$H_SYM_KERNEL"
      "$CORE_UTIL" cat "$SYM_CLOSURE_STABLE"
    } > "$S2_CACHE_MOD.tmp.$$"
    "$FS_OPS" mv -f "$S2_CACHE_MOD.tmp.$$" "$S2_CACHE_MOD"
  fi
fi
T_S2_MS=$(( $(now_ms) - T_S2_0 ))

# ---------------- Stage 3: Record Projector ----------------
T_S3_0="$(now_ms)"
K3="$(printf 's3|%s|%s|%s\n' "$H_S3_BIN" "$K2" "$S2_LEN" | sha256_stdin)"
S3_CACHE_IR="$CACHE_DIR/s3/${K3}.ir.s32"
S3_CACHE_N="$CACHE_DIR/s3/${K3}.n"
if [ "$NO_CACHE" -eq 0 ] && [ "$FORCE_COLD" -eq 0 ] && [ -f "$S3_CACHE_IR" ] && [ -f "$S3_CACHE_N" ]; then
  S3_STATE="HIT"
  IFS= read -r S3_N < "$S3_CACHE_N"
  IR_PATH="$S3_CACHE_IR"
else
  S3_STATE="MISS"
  {
    u64le 1048576
    u64le 760000
    "$CORE_UTIL" dd if="$S2_OUT_PATH" bs=4 skip=2048 count="$S2_LEN" status=none
    "$CORE_UTIL" dd if=/dev/zero bs=4 count=$(( 760000 - S2_LEN )) status=none
  } > "$WORK/s3.in"
  "$ENV_EXEC" "$PROJECTOR" < "$WORK/s3.in" > "$WORK/s3.out"
  S3_MAGIC="$(read_i32 "$WORK/s3.out" 11004)"
  S3_N="$(read_i32 "$WORK/s3.out" 11005)"
  if [ "$S3_MAGIC" != "91001" ] || [ "$S3_N" -le 0 ]; then
    echo "Stage 3 (projector) failed: magic=$S3_MAGIC n=$S3_N" >&2
    exit 1
  fi
  IR_WORDS=$(( 4 + 5 * S3_N ))
  "$CORE_UTIL" dd if="$WORK/s3.out" of="$WORK/ir.s32" bs=4 skip=11004 count="$IR_WORDS" status=none
  IR_PATH="$WORK/ir.s32"
  if [ "$NO_CACHE" -eq 0 ]; then
    cas_store "$IR_PATH" "$S3_CACHE_IR"
    printf '%s\n' "$S3_N" > "$S3_CACHE_N.tmp.$$"
    "$FS_OPS" mv -f "$S3_CACHE_N.tmp.$$" "$S3_CACHE_N"
  fi
fi
T_S3_MS=$(( $(now_ms) - T_S3_0 ))

# ---------------- Stage 4: Record Emitter ----------------
T_S4_0="$(now_ms)"
K4="$(printf 's4|%s|%s|%s|%s|%s|%s\n' "$H_S4_BIN" "$H_ATLAS" "$H_ENTRY_SHA" "$H_MOD_CLOSURE" "$K2" "$K3" | sha256_stdin)"
S4_CACHE_MACH="$CACHE_DIR/s4/${K4}.machine.s32"
S4_CACHE_META="$CACHE_DIR/s4/${K4}.meta"
S4_CACHE_MOD="$CACHE_DIR/s4/${K4}.mod.tsv"
if [ "$NO_CACHE" -eq 0 ] && [ "$FORCE_COLD" -eq 0 ] && [ -f "$S4_CACHE_MACH" ] && [ -f "$S4_CACHE_META" ]; then
  S4_STATE="HIT"
  read -r S4_LEN S4_OFF < "$S4_CACHE_META"
  MACH_PATH="$S4_CACHE_MACH"
else
  S4_STATE="MISS"
  S2_N="$(read_i32 "$S2_OUT_PATH" 2049)"
  S2_F="$(read_i32 "$S2_OUT_PATH" 2050)"
  S2_MODE="$(read_i32 "$S2_OUT_PATH" 2052)"
  S2_EXT=0
  if [ "$S2_MODE" -lt -3 ] && [ "$S2_MODE" -gt -1000 ]; then
    S2_EXT=5
  fi
  S2_LN=$(( 9 + 26 * S2_N + 44 * S2_F + S2_EXT ))
  S2_PL=$(( S2_LEN - S2_LN ))
  if [ "$S2_PL" -gt 0 ]; then
    "$CORE_UTIL" dd if="$S2_OUT_PATH" of="$WORK/pool.s32" bs=4 skip=$(( 2048 + S2_LN )) count="$S2_PL" status=none
    "$CORE_UTIL" cat "$IR_PATH" "$ATLAS" "$WORK/pool.s32" > "$WORK/loan.s32"
  else
    "$CORE_UTIL" cat "$IR_PATH" "$ATLAS" > "$WORK/loan.s32"
  fi
  LOAN_BYTES="$(file_size "$WORK/loan.s32")"
  LOAN_WORDS=$(( LOAN_BYTES / 4 ))
  {
    u64le 2097152
    u64le "$LOAN_WORDS"
    "$CORE_UTIL" cat "$WORK/loan.s32"
  } > "$WORK/s4.in"
  "$ENV_EXEC" "$EMITTER" < "$WORK/s4.in" > "$WORK/s4.out"
  S4_STATUS="$(read_i32 "$WORK/s4.out" 0)"
  S4_LEN="$(read_i32 "$WORK/s4.out" 1)"
  S4_OFF="$(read_i32 "$WORK/s4.out" 2)"
  S4_OK="$(read_i32 "$WORK/s4.out" 3)"
  if [ "$S4_STATUS" != "1" ] || [ "$S4_OK" != "1" ] || [ "$S4_LEN" -le 0 ]; then
    echo "Stage 4 (emitter) failed: status=$S4_STATUS ok=$S4_OK len=$S4_LEN" >&2
    exit 1
  fi
  "$CORE_UTIL" dd if="$WORK/s4.out" of="$WORK/machine.s32" bs=4 skip=262144 count="$S4_LEN" status=none
  MACH_PATH="$WORK/machine.s32"
  if [ "$NO_CACHE" -eq 0 ]; then
    cas_store "$MACH_PATH" "$S4_CACHE_MACH"
    printf '%s %s\n' "$S4_LEN" "$S4_OFF" > "$S4_CACHE_META.tmp.$$"
    "$FS_OPS" mv -f "$S4_CACHE_META.tmp.$$" "$S4_CACHE_META"
    {
      printf 'stage\ts4\nkey\t%s\nmodule_sha256\t%s\nstage_elf_sha256\t%s\nimports_closure_sha256\t%s\nsym_closure_sha256\t%s\nsym_kernel_sha256\t%s\n' "$K4" "$H_ENTRY_SHA" "$H_S4_BIN" "$H_MOD_CLOSURE" "$H_SYM_CLOSURE" "$H_SYM_KERNEL"
      "$CORE_UTIL" cat "$SYM_CLOSURE_STABLE"
    } > "$S4_CACHE_MOD.tmp.$$"
    "$FS_OPS" mv -f "$S4_CACHE_MOD.tmp.$$" "$S4_CACHE_MOD"
    printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$S4_LEN" "$S4_OFF" "$K2" "$K3" "$K4" "$H_MOD_CLOSURE" > "$CACHE_DIR/s4/${K4}.frag.meta.tmp.$$"
    "$FS_OPS" mv -f "$CACHE_DIR/s4/${K4}.frag.meta.tmp.$$" "$CACHE_DIR/s4/${K4}.frag.meta"
  fi
fi
T_S4_MS=$(( $(now_ms) - T_S4_0 ))

# ---------------- Stage 5: Record ELF Linker ----------------
T_S5_0="$(now_ms)"
K5="$(printf 's5|%s|%s|%s|%s|%s|%s|%s|cap=%s\n' "$H_S5_BIN" "$K4" "$S4_LEN" "$S4_OFF" "$REGIONS" "$SCALARS" "$BOOL_MASK:$FLAGS" "$CAP_MASK" | sha256_stdin)"
S5_CACHE_ELF="$CACHE_DIR/s5/${K5}.elf"
if [ "$NO_CACHE" -eq 0 ] && [ "$FORCE_COLD" -eq 0 ] && [ -f "$S5_CACHE_ELF" ]; then
  S5_STATE="HIT"
  "$FS_OPS" cp -f "$S5_CACHE_ELF" "$OUT"
else
  S5_STATE="MISS"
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
    i32le 0
    "$CORE_UTIL" cat "$MACH_PATH"
  } > "$WORK/s5.in"
  "$ENV_EXEC" "$LINKER" < "$WORK/s5.in" > "$WORK/s5.out"
  S5_STATUS="$(read_i32 "$WORK/s5.out" 0)"
  S5_ELFLEN="$(read_i32 "$WORK/s5.out" 1)"
  if [ "$S5_STATUS" != "1" ] || [ "$S5_ELFLEN" -le 176 ]; then
    echo "Stage 5 (linker) failed: status=$S5_STATUS elfLen=$S5_ELFLEN" >&2
    exit 1
  fi
  "$CORE_UTIL" dd if="$WORK/s5.out" bs=1 skip=256 count=$(( S5_ELFLEN * 4 )) status=none \
    | "$ENV_EXEC" "$U32_TO_U8" > "$OUT"
  # S5 may omit trailing zero words; zero-pad to declared S5_ELFLEN to match gs_launcher_p2.elf and ph[0].p_filesz.
  _OUT_BYTES="$(file_size "$OUT")"
  if [ "$_OUT_BYTES" -lt "$S5_ELFLEN" ]; then
    "$CORE_UTIL" dd if=/dev/zero bs=1 count=$(( S5_ELFLEN - _OUT_BYTES )) status=none >> "$OUT"
  elif [ "$_OUT_BYTES" -gt "$S5_ELFLEN" ]; then
    echo "Stage 5 (linker) output overflow: got=$_OUT_BYTES expected=$S5_ELFLEN" >&2
    exit 1
  fi
  if [ "$NO_CACHE" -eq 0 ]; then
    cas_store "$OUT" "$S5_CACHE_ELF"
  fi
fi
"$FS_OPS" chmod 700 "$OUT"
if [ "$NO_CACHE" -eq 0 ]; then
  S5_CACHE_LINK="$CACHE_DIR/s5/${K5}.link.tsv"
  if [ "$FORCE_COLD" -eq 1 ] || [ ! -f "$S5_CACHE_LINK" ]; then
    OUT_SHA="$(sha256_file "$OUT")"
    {
      printf 'stage\ts5\nkey\t%s\ns2_key\t%s\ns4_key\t%s\ns4_len\t%s\ns4_off\t%s\nimports_closure_sha256\t%s\nsym_closure_sha256\t%s\nsym_kernel_sha256\t%s\nelf_sha256\t%s\nmodules_total\t%s\nmodules_reused\t%s\nmodules_rebuilt\t%s\n' \
        "$K5" "$K2" "$K4" "$S4_LEN" "$S4_OFF" "$H_MOD_CLOSURE" "$H_SYM_CLOSURE" "$H_SYM_KERNEL" "$OUT_SHA" "$MOD_TOTAL" "$MOD_REUSED" "$MOD_REBUILT"
      "$CORE_UTIL" cat "$SYM_CLOSURE_MANIFEST"
    } > "${S5_CACHE_LINK}.tmp.$$"
    "$FS_OPS" mv -f "${S5_CACHE_LINK}.tmp.$$" "$S5_CACHE_LINK"
  fi
fi
if [ "$NO_CACHE" -eq 0 ] && [ -z "$MANIFEST_PATH" ] && [ -n "${_fast_key:-}" ]; then
  printf '%s %s %s %s %s %s %s %s\n' "$K1" "$K2" "$K3" "$K4" "$K5" "$H_MOD_CLOSURE" "$H_SYM_CLOSURE" "$MOD_TOTAL" > "$CACHE_DIR/s5/${_fast_key}.fast.tmp.$$"
  "$FS_OPS" mv -f "$CACHE_DIR/s5/${_fast_key}.fast.tmp.$$" "$CACHE_DIR/s5/${_fast_key}.fast"
fi
T_S5_MS=$(( $(now_ms) - T_S5_0 ))
T_TOTAL_MS=$(( $(now_ms) - T_TOTAL_START ))

if [ "$SHOW_METRICS" -eq 1 ]; then
  OUT_BYTES="$(file_size "$OUT")"
  _mc12="$(printf '%.12s' "$H_MOD_CLOSURE")"
  _sc12="$(printf '%.12s' "$H_SYM_CLOSURE")"
  _sk12="$(printf '%.12s' "$H_SYM_KERNEL")"
  _k212="$(printf '%.12s' "$K2")"
  _k412="$(printf '%.12s' "$K4")"
  echo "GS_INC_METRICS hash=$HASH_BACKEND total_ms=$T_TOTAL_MS bytes=$OUT_BYTES mod_closure=$_mc12 sym_closure=$_sc12 sym_kernel=$_sk12 mod_total=$MOD_TOTAL mod_reused=$MOD_REUSED mod_rebuilt=$MOD_REBUILT s2_key=$_k212 s4_key=$_k412 s1=$S1_STATE:${T_S1_MS}ms s2=$S2_STATE:${T_S2_MS}ms s3=$S3_STATE:${T_S3_MS}ms s4=$S4_STATE:${T_S4_MS}ms s5=$S5_STATE:${T_S5_MS}ms" >&2
fi

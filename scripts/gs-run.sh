#!/bin/sh
# Pure-GS Zero-Dependency Universal App Runner & Benchmark CLI v2
# (0 Python, 0 Node, 0 awk, 0 libc, 0 /tmp scratch, 1-fork ELF64 guard)
# Usage:
#   sh scripts/gs-run.sh --list
#   sh scripts/gs-run.sh --smoke
#   sh scripts/gs-run.sh --bench [iterations]
#   sh scripts/gs-run.sh [--json] [--no-sandbox] [--verify-toolchain] [--batch] [--fields k0,k1,...] <app|file.gs|file.elf> [i64_arg1 i64_arg2 ...]
#   sh scripts/gs run [--json] [--no-sandbox] [--verify-toolchain] [--batch] [--fields k0,k1,...] <app|file.gs|file.elf> [i64_arg1 i64_arg2 ...]
#   sh scripts/gs-run.sh --help
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
cd "$ROOT"
PURE_DIR="$ROOT/selfhost-pure-gs"
APPS_DIR="$ROOT/apps/pure-gs"
CACHE_DIR="$ROOT/.gs-cache"
CAS_DIR="$CACHE_DIR/cas"
SEED_BIN="$ROOT/bootstrap/gs-seed.x86_64.elf"

resolve_elf() {
  for _c in "$@"; do
    if [ -x "$_c" ]; then
      printf '%s\n' "$_c"
      return 0
    fi
  done
  printf '%s\n' "$1"
}

if [ -f "$CAS_DIR/native-record-instruction-atlas.s32" ] && [ -x "$CAS_DIR/native-record-elf-linker-linux.elf" ]; then
  GEN_DIR="$CAS_DIR"
elif [ -f "$PURE_DIR/gen/native-record-instruction-atlas.s32" ] && [ -x "$PURE_DIR/gen/native-record-elf-linker-linux.elf" ]; then
  GEN_DIR="$PURE_DIR/gen"
else
  GEN_DIR="$ROOT/bootstrap/stages"
fi
LAUNCHER=$(resolve_elf "$CAS_DIR/gs_launcher_p2.elf" "$PURE_DIR/bin/gs_launcher_p2.elf" "$ROOT/bootstrap/stages/gs_launcher_p2.elf")
DRIVER_ELF=$(resolve_elf "$CAS_DIR/gs_driver_p3.elf" "$PURE_DIR/bin/gs_driver_p3.elf" "$SEED_BIN")
GUARD_ELF=$(resolve_elf "$CAS_DIR/gs_elf64_guard.elf" "$PURE_DIR/bin/gs_elf64_guard.elf")
FS_OPS_ELF=$(resolve_elf "$CAS_DIR/gs_fs_ops.elf" "$PURE_DIR/bin/gs_fs_ops.elf")
MKTEMP_ELF=$(resolve_elf "$CAS_DIR/gs_mktemp.elf" "$PURE_DIR/bin/gs_mktemp.elf")
CORE_UTIL_ELF=$(resolve_elf "$CAS_DIR/gs_core_util.elf" "$PURE_DIR/bin/gs_core_util.elf")
SHA256_ELF=$(resolve_elf "$CAS_DIR/gs_sha256.elf" "$PURE_DIR/bin/gs_sha256.elf")
PACK_LE_ELF=$(resolve_elf "$CAS_DIR/gs_pack_le.elf" "$PURE_DIR/bin/gs_pack_le.elf")
ENV_EXEC_ELF=$(resolve_elf "$CAS_DIR/gs_env_exec.elf" "$PURE_DIR/bin/gs_env_exec.elf")
OD_READ_ELF=$(resolve_elf "$CAS_DIR/gs_od_read.elf" "$PURE_DIR/bin/gs_od_read.elf")
BUILD_ELF=$(resolve_elf "$CAS_DIR/gs_build.elf" "$ROOT/scripts/pure-gs/gs_build.elf" "$DRIVER_ELF")
DETECT_SCALARS_ELF=$(resolve_elf "$CAS_DIR/gs_detect_scalars.elf" "$PURE_DIR/bin/gs_detect_scalars.elf")
CLOCK_MS_ELF=$(resolve_elf "$CAS_DIR/gs_clock_ms.elf" "$PURE_DIR/bin/gs_clock_ms.elf")

fs_ops() {
  if [ -x "$FS_OPS_ELF" ]; then
    "$FS_OPS_ELF" "$@"
  else
    _cmd=$1; shift
    case "$_cmd" in
      mkdir|rm|cp|mv|chmod) "$_cmd" "$@" ;;
      *) echo "ERR: unsupported fs_ops subcommand: $_cmd" >&2; return 1 ;;
    esac
  fi
}

mktemp_cmd() {
  if [ -x "$MKTEMP_ELF" ]; then
    "$MKTEMP_ELF" "$@"
  else
    mktemp "$@"
  fi
}

core_size() {
  if [ -x "$CORE_UTIL_ELF" ]; then
    "$CORE_UTIL_ELF" size "$1"
  else
    wc -c < "$1" | tr -d '[:space:]'
  fi
}

core_dd_zero() {
  if [ -x "$CORE_UTIL_ELF" ]; then
    "$CORE_UTIL_ELF" dd if=/dev/zero bs=8 count="$1" of="$2" 2>/dev/null
  else
    dd if=/dev/zero bs=8 count="$1" of="$2" 2>/dev/null
  fi
}

env_exec() {
  if [ -x "$ENV_EXEC_ELF" ]; then
    "$ENV_EXEC_ELF" "$@"
  elif [ "${1:-}" = "-e" ]; then
    shift
    env "$@"
  else
    env -i PATH=/usr/local/bin:/usr/bin:/bin "$@"
  fi
}

fs_ops mkdir -p "$CACHE_DIR"
TMP_DIR=$(mktemp_cmd -d "$CACHE_DIR/.run.XXXXXX")
trap 'fs_ops rm -rf "$TMP_DIR"' EXIT

sha256_file() {
  if [ -x "$SHA256_ELF" ]; then
    set -- $("$SHA256_ELF" "$1")
    printf '%s\n' "$1"
  elif [ -x "$SEED_BIN" ] && _sh_out=$("$SEED_BIN" --sha256 "$1" 2>/dev/null) && [ -n "$_sh_out" ]; then
    set -- $_sh_out
    printf '%s\n' "$1"
  else
    set -- $(sha256sum "$1")
    printf '%s\n' "$1"
  fi
}

sha256_stdin() {
  if [ -x "$SHA256_ELF" ]; then
    set -- $("$SHA256_ELF")
    printf '%s\n' "$1"
  else
    set -- $(sha256sum)
    printf '%s\n' "$1"
  fi
}

TC_FP_CACHE="${GS_RUN_TC_FP_CACHE:-$CACHE_DIR/tc_fp.cache}"
VERIFY_TOOLCHAIN="${GS_RUN_VERIFY_TOOLCHAIN:-0}"

is_sha256_hex() {
  _h="$1"
  [ "${#_h}" -eq 64 ] || return 1
  case "$_h" in
    *[!0-9a-f]*) return 1 ;;
    *) return 0 ;;
  esac
}

toolchain_fp_raw() {
  if [ -x "$SHA256_ELF" ]; then
    "$SHA256_ELF" "$@" | sha256_stdin
  else
    sha256sum "$@" | sha256_stdin
  fi
}

toolchain_manifest() {
  stat -c '%n|%.9Y|%s' "$@" 2>/dev/null
}

write_tc_fp_cache() {
  _fp="$1"
  _mf="$2"
  _tmp_tc=$(mktemp_cmd "$TMP_DIR/tcfp.XXXXXX")
  {
    printf 'v1 %s\n' "$_fp"
    printf '%s\n' "$_mf"
  } > "$_tmp_tc" && fs_ops mv -f "$_tmp_tc" "$TC_FP_CACHE"
}

toolchain_fp() {
  set -- "$LAUNCHER" "$GEN_DIR"/*.elf "$GEN_DIR"/native-record-instruction-atlas.s32
  _live_mf=$(toolchain_manifest "$@") || {
    echo "ERR: failed to stat toolchain files for TC_FP manifest" >&2
    return 1
  }
  _cached_ok=0
  _cached_fp=""
  _cached_mf=""
  if [ -f "$TC_FP_CACHE" ]; then
    IFS= read -r _hdr < "$TC_FP_CACHE" || _hdr=""
    case "$_hdr" in
      'v1 '*)
        _cached_fp=${_hdr#v1 }
        if ! is_sha256_hex "$_cached_fp"; then
          echo "ERR: corrupt TC_FP cache header in $TC_FP_CACHE (fail-closed)" >&2
          return 1
        fi
        _cached_mf=$(tail -n +2 "$TC_FP_CACHE" 2>/dev/null) || _cached_mf=""
        if [ -z "$_cached_mf" ]; then
          echo "ERR: corrupt TC_FP cache manifest in $TC_FP_CACHE (fail-closed)" >&2
          return 1
        fi
        _cached_ok=1
        ;;
      *)
        echo "ERR: corrupt TC_FP cache format in $TC_FP_CACHE (fail-closed)" >&2
        return 1
        ;;
    esac
  fi

  if [ "$VERIFY_TOOLCHAIN" = "1" ]; then
    _fresh_fp=$(toolchain_fp_raw "$@") || return 1
    if ! is_sha256_hex "$_fresh_fp"; then
      echo "ERR: failed to compute toolchain SHA-256 fingerprint (fail-closed)" >&2
      return 1
    fi
    if [ "$_cached_ok" = "1" ] && [ "$_cached_mf" = "$_live_mf" ] && [ "$_cached_fp" != "$_fresh_fp" ]; then
      echo "ERR: TC_FP cache mismatch in $TC_FP_CACHE (cached=$_cached_fp fresh=$_fresh_fp; fail-closed)" >&2
      return 1
    fi
    write_tc_fp_cache "$_fresh_fp" "$_live_mf" || return 1
    printf '%s\n' "$_fresh_fp"
    return 0
  fi

  if [ "$_cached_ok" = "1" ] && [ "$_cached_mf" = "$_live_mf" ]; then
    printf '%s\n' "$_cached_fp"
    return 0
  fi

  _fresh_fp=$(toolchain_fp_raw "$@") || return 1
  if ! is_sha256_hex "$_fresh_fp"; then
    echo "ERR: failed to compute toolchain SHA-256 fingerprint (fail-closed)" >&2
    return 1
  fi
  write_tc_fp_cache "$_fresh_fp" "$_live_mf" || return 1
  printf '%s\n' "$_fresh_fp"
}

pack_i64() {
  if [ -x "$PACK_LE_ELF" ]; then
    "$PACK_LE_ELF" i64 "$@" || {
      echo "ERR: invalid or out-of-range signed i64 arg (expected [-9223372036854775808..9223372036854775807])" >&2
      return 1
    }
  else
    for _pv in "$@"; do
      _pu=$((_pv))
      _fmt=$(printf '\\%03o\\%03o\\%03o\\%03o\\%03o\\%03o\\%03o\\%03o' \
        $(( _pu & 255 )) \
        $(( (_pu >> 8) & 255 )) \
        $(( (_pu >> 16) & 255 )) \
        $(( (_pu >> 24) & 255 )) \
        $(( (_pu >> 32) & 255 )) \
        $(( (_pu >> 40) & 255 )) \
        $(( (_pu >> 48) & 255 )) \
        $(( (_pu >> 56) & 255 )))
      printf "$_fmt"
    done
  fi
}

unpack_i64() {
  if [ -x "$OD_READ_ELF" ]; then
    set -- $("$OD_READ_ELF" i64)
    if [ $# -lt 1 ]; then
      echo "ERR: unpack_i64 received empty/short output" >&2
      return 1
    fi
    printf '%s' "$1"
  else
    set -- $(dd bs=8 count=1 2>/dev/null | od -An -v -t u1)
    [ $# -eq 8 ] || return 0
    printf '%s' "$(( $1 + ($2 << 8) + ($3 << 16) + ($4 << 24) + ($5 << 32) + ($6 << 40) + ($7 << 48) + ($8 << 56) ))"
  fi
}

check_zero_libc_elf64() {
  [ -f "$1" ] || return 1
  if [ -x "$DRIVER_ELF" ]; then
    env_exec "$DRIVER_ELF" --check-elf64 "$1" >/dev/null 2>&1 && return 0 || return 1
  fi
  [ -x "$GUARD_ELF" ] || return 1
  [ -x "$OD_READ_ELF" ] || return 1
  set -- $("$OD_READ_ELF" u2 "$1" 236 2>/dev/null)
  [ $# -ge 118 ] || return 1
  hdr=$(mktemp_cmd "$TMP_DIR/hdr.XXXXXX")
  pack_i64 \
    "$(( $1 + ($2 << 16) ))" \
    "$(( $3 + (($4 & 255) << 16) ))" \
    "$(( ${9} + (${10} << 16) ))" \
    "$(( ${11} + (${12} << 16) ))" \
    "$(( ${13} + (${14} << 16) ))" \
    "$(( ${17} + (${18} << 16) ))" \
    "$(( ${27} + (${28} << 16) ))" \
    "${29}" \
    "$(( ${33} + (${34} << 16) ))" \
    "$(( ${61} + (${62} << 16) ))" \
    "$(( ${89} + (${90} << 16) ))" \
    "$(( ${117} + (${118} << 16) ))" > "$hdr"
  g_rc=$(env_exec "$GUARD_ELF" < "$hdr" | unpack_i64)
  fs_ops rm -f "$hdr"
  [ "$g_rc" = "0" ] && return 0 || return 1
}

detect_scalars() {
  if [ -x "$DETECT_SCALARS_ELF" ]; then
    "$DETECT_SCALARS_ELF" "$1"
    return $?
  fi
  _sig=$(sed -n '/\bfn[[:space:]][[:space:]]*[A-Za-z_][A-Za-z0-9_]*[[:space:]]*(/{s/.*(\([^)]*\)).*/\1/p;q;}' "$1")
  _sig=$(printf '%s' "$_sig" | tr -d '[:space:]')
  if [ -z "$_sig" ]; then
    printf '0\n'
  else
    _old_ifs=$IFS
    IFS=,
    set -- $_sig
    IFS=$_old_ifs
    _cnt=0
    for _p in "$@"; do
      [ -n "$_p" ] && _cnt=$((_cnt + 1))
    done
    printf '%s\n' "$_cnt"
  fi
}

clock_ms() {
  if [ -x "$CLOCK_MS_ELF" ]; then
    "$CLOCK_MS_ELF"
  else
    _cm=$(date +%s%3N 2>/dev/null)
    case "$_cm" in
      ''|*[!0-9]*) printf '%s000\n' "$(date +%s)" ;;
      *) printf '%s\n' "$_cm" ;;
    esac
  fi
}

resolve_app_elf() {
  gs_src="$1"
  snap=$(mktemp_cmd "$TMP_DIR/snap.XXXXXX")
  _has_imp=0
  while IFS= read -r _il || [ -n "$_il" ]; do
    _ilt=${_il#"${_il%%[![:space:]]*}"}
    case "$_ilt" in 'import '*) _has_imp=1; break ;; esac
  done < "$gs_src"
  if [ "$_has_imp" = "1" ]; then
    : > "$snap"
    _dep_file=$(mktemp_cmd "$TMP_DIR/deps.XXXXXX")
    "$BUILD_ELF" --list-deps "$gs_src" > "$_dep_file" || { fs_ops rm -f "$_dep_file" "$snap"; echo "ERR: import resolution failed" >&2; return 1; }
    printf '%s\n' "$gs_src" >> "$_dep_file"
    while IFS= read -r _df || [ -n "$_df" ]; do
      [ -n "$_df" ] || continue
      while IFS= read -r _dl || [ -n "$_dl" ]; do
        _dlt=${_dl#"${_dl%%[![:space:]]*}"}
        case "$_dlt" in 'import '*) continue ;; esac
        printf '%s\n' "$_dl" >> "$snap"
      done < "$_df"
    done < "$_dep_file"
    fs_ops rm -f "$_dep_file"
  else
    fs_ops cp -f "$gs_src" "$snap"
  fi
  src_h=$(sha256_file "$snap")
  abi_cache="$CACHE_DIR/sh_abi_$src_h.txt"
  if [ -f "$abi_cache" ]; then
    IFS= read -r RES_SCALARS < "$abi_cache"
  else
    RES_SCALARS=$(detect_scalars "$snap")
    tmp_abi=$(mktemp_cmd "$TMP_DIR/abi.XXXXXX")
    printf '%s\n' "$RES_SCALARS" > "$tmp_abi" && fs_ops mv -f "$tmp_abi" "$abi_cache"
  fi
  cas_key=$(printf '%s|%s|%s' "$TC_FP" "$src_h" "$RES_SCALARS" | sha256_stdin)
  RES_ELF="$CACHE_DIR/sh_app_$cas_key.elf"
  if [ ! -x "$RES_ELF" ] || ! check_zero_libc_elf64 "$RES_ELF"; then
    fs_ops rm -f "$RES_ELF"
    tmp_elf=$(mktemp_cmd "$TMP_DIR/elf.XXXXXX")
    if [ -x "$DRIVER_ELF" ]; then
      if [ "$_has_imp" = "1" ]; then
        env_exec "$DRIVER_ELF" --det-compile "$gs_src" "$tmp_elf" >/dev/null || { fs_ops rm -f "$tmp_elf" "$snap"; echo "ERR: gs_driver_p3.elf --det-compile failed" >&2; return 1; }
      else
        env_exec "$DRIVER_ELF" --det-compile "$snap" "$tmp_elf" --ordinal -1 --regions 0 --scalars "$RES_SCALARS" --bool-mask 0 --scalar-result >/dev/null || { fs_ops rm -f "$tmp_elf" "$snap"; echo "ERR: gs_driver_p3.elf --det-compile failed" >&2; return 1; }
      fi
    else
      env_exec -e GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$snap" "$tmp_elf" --ordinal -1 --regions 0 --scalars "$RES_SCALARS" --bool-mask 0 --scalar-result
      check_zero_libc_elf64 "$tmp_elf" || { fs_ops rm -f "$tmp_elf" "$snap"; echo "ERR: invalid ELF64" >&2; return 1; }
    fi
    fs_ops chmod 755 "$tmp_elf"
    fs_ops mv -f "$tmp_elf" "$RES_ELF"
  fi
  fs_ops rm -f "$snap"
}

USAGE_LINE="Usage: scripts/gs-run.sh [--json] [--no-sandbox] [--verify-toolchain] [--batch] [--fields k0,k1,...] <app|file.gs|file.elf> [i64_args...] | --list | --smoke | --bench [N] | --help (hint: compiled ELFs take packed i64 LE stdin; pass decimal ints here)"

is_i64() {
  case "$1" in
    ''|'-') return 1 ;;
    -*) _n=${1#-} ;;
    *) _n=$1 ;;
  esac
  case "$_n" in
    ''|*[!0-9]*) return 1 ;;
    *) return 0 ;;
  esac
}

json_escape() {
  _s=$1
  _out=""
  while [ -n "$_s" ]; do
    _rest=${_s#?}
    _ch=${_s%"$_rest"}
    case "$_ch" in
      '\') _out="${_out}\\\\" ;;
      '"') _out="${_out}\\\"" ;;
      *) _out="${_out}${_ch}" ;;
    esac
    _s=$_rest
  done
  printf '%s' "$_out"
}

if [ $# -lt 1 ]; then
  echo "$USAGE_LINE" >&2
  exit 2
fi

if [ "$1" = "--help" ] || [ "$1" = "-h" ]; then
  echo "$USAGE_LINE"
  exit 0
fi

if [ "$1" = "--verify-toolchain" ]; then
  VERIFY_TOOLCHAIN=1
  shift
  if [ $# -lt 1 ]; then
    echo "$USAGE_LINE" >&2
    exit 2
  fi
fi

case "$1" in
  *.elf) TC_FP="" ;;
  --list|--smoke|--bench)
    TC_FP=$(toolchain_fp) ;;
  *)
    TC_FP="" ;;
esac

if [ "$1" = "--list" ]; then
  for d in "$APPS_DIR"/*; do
    [ -f "$d/main.gs" ] || continue
    app=${d##*/}
    src_h=$(sha256_file "$d/main.gs")
    abi_cache="$CACHE_DIR/sh_abi_$src_h.txt"
    if [ -f "$abi_cache" ]; then
      IFS= read -r sc < "$abi_cache"
    else
      sc=$(detect_scalars "$d/main.gs")
    fi
    cas_key=$(printf '%s|%s|%s' "$TC_FP" "$src_h" "$sc" | sha256_stdin)
    cas_elf="$CACHE_DIR/sh_app_$cas_key.elf"
    if [ -x "$cas_elf" ] && check_zero_libc_elf64 "$cas_elf"; then
      sz=$(core_size "$cas_elf")
      printf '%s\tabi=%sq\tcas=HIT\telf=%sB\n' "$app" "$sc" "$sz"
    else
      printf '%s\tabi=%sq\tcas=MISS\n' "$app" "$sc"
    fi
  done
  exit 0
fi

if [ "$1" = "--smoke" ]; then
  PIDS=""
  FAILS=0
  for d in "$APPS_DIR"/*; do
    [ -f "$d/main.gs" ] || continue
    app=${d##*/}
    (
      resolve_app_elf "$d/main.gs"
      z_in="$TMP_DIR/smoke_z_$app.in"
      core_dd_zero "$RES_SCALARS" "$z_in"
      z1=$(env_exec "$RES_ELF" < "$z_in" | unpack_i64)
      z2=$(env_exec "$RES_ELF" < "$z_in" | unpack_i64)
      [ -n "$z1" ] && [ "$z1" = "$z2" ] || exit 1
      nz_args=""; i=1
      while [ "$i" -le "$RES_SCALARS" ]; do nz_args="$nz_args $i"; i=$((i + 1)); done
      nz_in="$TMP_DIR/smoke_nz_$app.in"
      # shellcheck disable=SC2086
      pack_i64 $nz_args > "$nz_in"
      n1=$(env_exec "$RES_ELF" < "$nz_in" | unpack_i64)
      n2=$(env_exec "$RES_ELF" < "$nz_in" | unpack_i64)
      [ -n "$n1" ] && [ "$n1" = "$n2" ] || exit 1
      printf 'SMOKE_%s=PASS abi=%sq zero=%s nz=%s\n' "$app" "$RES_SCALARS" "$z1" "$n1" > "$TMP_DIR/smoke_$app.out"
    ) &
    PIDS="$PIDS $!"
  done
  for p in $PIDS; do
    wait "$p" || FAILS=$((FAILS + 1))
  done
  for o in "$TMP_DIR"/smoke_*.out; do [ -f "$o" ] && while IFS= read -r _ol || [ -n "$_ol" ]; do printf '%s\n' "$_ol"; done < "$o"; done
  [ "$FAILS" = "0" ] || { echo "GS_RUN_SMOKE=FAIL ($FAILS)" >&2; exit 1; }
  echo "GS_RUN_SMOKE=PASS"
  exit 0
fi

if [ "$1" = "--bench" ]; then
  ITERS="${2:-50}"
  for d in "$APPS_DIR"/*; do
    [ -f "$d/main.gs" ] || continue
    app=${d##*/}
    resolve_app_elf "$d/main.gs"
    z_in="$TMP_DIR/bench_$app.in"
    core_dd_zero "$RES_SCALARS" "$z_in"
    t0=$(clock_ms)
    i=0
    while [ "$i" -lt "$ITERS" ]; do
      env_exec "$RES_ELF" < "$z_in" >/dev/null
      i=$((i + 1))
    done
    t1=$(clock_ms)
    dt=$((t1 - t0))
    [ "$dt" -le 0 ] && dt=1
    ops=$(( (ITERS * 1000) / dt ))
    printf 'BENCH_%s\titers=%s\twall=%sms\tops_per_sec=%s\n' "$app" "$ITERS" "$dt" "$ops"
  done
  exit 0
fi

OUT_JSON=0
FIELDS_SPEC=""
BATCH_MODE=0
BATCH_ELF_DYNAMIC=0
SANDBOX_MODE=1
run_app_elf() {
  if [ "$SANDBOX_MODE" = "1" ]; then
    if [ ! -x "$SEED_BIN" ]; then
      echo "ERR: Landlock sandbox is enabled by default, but $SEED_BIN is missing or not executable (sync bootstrap/gs-seed.x86_64.elf from origin/main, or pass --no-sandbox to opt out explicitly)" >&2
      return 2
    fi
    _ll_err="$TMP_DIR/landlock.err"
    if env_exec "$SEED_BIN" --sandbox-landlock --landlock-ro "$1" --exec "$1" 2>"$_ll_err"; then
      return 0
    fi
    _ll_rc=$?
    if [ -f "$_ll_err" ]; then
      IFS= read -r _first_err < "$_ll_err" || _first_err=""
      case "$_first_err" in
        *"unknown flag: --sandbox-landlock"*)
          echo "ERR: $SEED_BIN does not support --sandbox-landlock (stale/pre-Landlock binary; sync bootstrap/gs-seed.x86_64.elf from origin/main, or pass --no-sandbox to opt out explicitly)" >&2
          ;;
        *)
          while IFS= read -r _el || [ -n "$_el" ]; do
            printf '%s\n' "$_el" >&2
          done < "$_ll_err"
          ;;
      esac
    fi
    return "$_ll_rc"
  fi
  env_exec "$1"
}
while [ $# -gt 0 ]; do
  case "$1" in
    --json)
      OUT_JSON=1
      shift
      ;;
    --no-sandbox)
      SANDBOX_MODE=0
      shift
      ;;
    --verify-toolchain)
      VERIFY_TOOLCHAIN=1
      shift
      ;;
    --batch)
      BATCH_MODE=1
      shift
      ;;
    --fields)
      if [ $# -lt 2 ] || [ -z "${2:-}" ]; then
        echo "ERR: --fields requires a comma-separated list of field names (e.g. --fields status,total,rem)" >&2
        exit 2
      fi
      FIELDS_SPEC="$2"
      shift 2
      ;;
    --fields=*)
      FIELDS_SPEC="${1#--fields=}"
      if [ -z "$FIELDS_SPEC" ]; then
        echo "ERR: --fields requires a comma-separated list of field names (e.g. --fields status,total,rem)" >&2
        exit 2
      fi
      shift
      ;;
    --help|-h)
      echo "$USAGE_LINE"
      exit 0
      ;;
    --)
      shift
      break
      ;;
    -*)
      echo "ERR: unknown option '$1'. $USAGE_LINE" >&2
      exit 2
      ;;
    *)
      break
      ;;
  esac
done

if [ $# -lt 1 ]; then
  echo "ERR: missing target app/file. $USAGE_LINE" >&2
  exit 2
fi
if [ "$SANDBOX_MODE" = "1" ]; then
  if [ ! -x "$SEED_BIN" ]; then echo "ERR: Landlock sandbox is enabled by default, but $SEED_BIN is missing or not executable (sync bootstrap/gs-seed.x86_64.elf from origin/main, or pass --no-sandbox to opt out explicitly)" >&2; exit 2; fi
  if "$SEED_BIN" --sandbox-landlock 2>&1 | grep -q "unknown flag: --sandbox-landlock"; then echo "ERR: $SEED_BIN does not support --sandbox-landlock (stale/pre-Landlock binary; sync bootstrap/gs-seed.x86_64.elf from origin/main, or pass --no-sandbox to opt out explicitly)" >&2; exit 2; fi
fi

APP="$1"
shift

case "$APP" in
  *.elf)
    [ -f "$APP" ] || { echo "ERR: elf not found: $APP" >&2; exit 2; }
    check_zero_libc_elf64 "$APP" || { echo "ERR: invalid zero-libc ELF64: $APP" >&2; exit 1; }
    RES_ELF="$APP"
    if [ "$BATCH_MODE" = "1" ]; then
      BATCH_ELF_DYNAMIC=1
      RES_SCALARS=1
    elif [ -n "$FIELDS_SPEC" ]; then
      RES_SCALARS=$(( $# + 1 ))
    else
      RES_SCALARS="$#"
    fi
    ;;
  *.gs)
    [ -f "$APP" ] || { echo "ERR: gs file not found: $APP" >&2; exit 2; }
    TC_FP=$(toolchain_fp)
    resolve_app_elf "$APP"
    ;;
  *)
    GS_FILE="$APPS_DIR/$APP/main.gs"
    [ -f "$GS_FILE" ] || { echo "ERR: app not found: $APP ($GS_FILE). $USAGE_LINE" >&2; exit 2; }
    TC_FP=$(toolchain_fp)
    resolve_app_elf "$GS_FILE"
    ;;
esac

if [ "$BATCH_MODE" = "1" ]; then
  if [ $# -gt 0 ]; then
    echo "ERR: --batch reads space-separated decimal i64 args per line from stdin (do not pass positional args)." >&2
    exit 2
  fi
  if [ -n "$FIELDS_SPEC" ]; then
    if [ "$RES_SCALARS" -lt 1 ]; then
      echo "ERR: --fields requires target ABI with at least 1 scalar (out_op selector)" >&2
      exit 2
    fi
    _batch_base_max=$((RES_SCALARS - 1))
  else
    _batch_base_max="$RES_SCALARS"
  fi
  TMP_IN="$TMP_DIR/batch_in.bin"
  _line_no=0
  while IFS= read -r _bline || [ -n "$_bline" ]; do
    _line_no=$((_line_no + 1))
    # Trim leading/trailing whitespace
    _bline=${_bline#"${_bline%%[![:space:]]*}"}
    _bline=${_bline%"${_bline##*[![:space:]]}"}
    case "$_bline" in
      ''|'#'*) continue ;;
    esac
    # Validate and collect args
    _b_args=""
    _b_json_args=""
    _b_cnt=0
    # shellcheck disable=SC2086
    for _tok in $_bline; do
      if ! is_i64 "$_tok"; then
        echo "ERR: --batch line $_line_no invalid decimal i64 arg '$_tok'. Hint: each line must contain space-separated decimal ints." >&2
        exit 2
      fi
      if [ "$BATCH_ELF_DYNAMIC" = "1" ] || [ "$_b_cnt" -lt "$_batch_base_max" ]; then
        _b_args="$_b_args $_tok"
        if [ -n "$_b_json_args" ]; then _b_json_args="$_b_json_args,$_tok"; else _b_json_args="$_tok"; fi
        _b_cnt=$((_b_cnt + 1))
      fi
    done
    if [ "$BATCH_ELF_DYNAMIC" != "1" ]; then
      while [ "$_b_cnt" -lt "$_batch_base_max" ]; do
        _b_args="$_b_args 0"
        if [ -n "$_b_json_args" ]; then _b_json_args="$_b_json_args,0"; else _b_json_args="0"; fi
        _b_cnt=$((_b_cnt + 1))
      done
    fi
    if [ -n "$FIELDS_SPEC" ]; then
      _b_fields_json=""
      _b_fields_txt=""
      _b_fidx=0
      _b_rem="$FIELDS_SPEC"
      while :; do
        case "$_b_rem" in
          *,*) _b_fk=${_b_rem%%,*}; _b_rem=${_b_rem#*,}; _b_more=1 ;;
          *) _b_fk="$_b_rem"; _b_rem=""; _b_more=0 ;;
        esac
        if [ -z "$_b_fk" ]; then
          echo "ERR: --fields contains an empty field name; use comma-separated names (e.g. status,total,rem)" >&2
          exit 2
        fi
        # shellcheck disable=SC2086
        pack_i64 $_b_args "$_b_fidx" > "$TMP_IN"
        _b_val=$(run_app_elf "$RES_ELF" < "$TMP_IN" | unpack_i64)
        if [ "$OUT_JSON" = "1" ]; then
          _b_ek=$(json_escape "$_b_fk")
          if [ -n "$_b_fields_json" ]; then _b_fields_json="$_b_fields_json,\"$_b_ek\":$_b_val"; else _b_fields_json="\"$_b_ek\":$_b_val"; fi
        else
          if [ -n "$_b_fields_txt" ]; then _b_fields_txt="$_b_fields_txt $_b_fk=$_b_val"; else _b_fields_txt="$_b_fk=$_b_val"; fi
        fi
        _b_fidx=$((_b_fidx + 1))
        [ "$_b_more" = "1" ] || break
      done
      if [ "$OUT_JSON" = "1" ]; then
        printf '{"line":%s,"base_args":[%s],"fields":{%s},"rc":0}\n' "$_line_no" "$_b_json_args" "$_b_fields_json"
      else
        printf '%s\n' "$_b_fields_txt"
      fi
    else
      # shellcheck disable=SC2086
      if [ -n "$_b_args" ]; then pack_i64 $_b_args > "$TMP_IN"; else : > "$TMP_IN"; fi
      _b_val=$(run_app_elf "$RES_ELF" < "$TMP_IN" | unpack_i64)
      if [ "$OUT_JSON" = "1" ]; then
        printf '{"line":%s,"args":[%s],"result":%s,"rc":0}\n' "$_line_no" "$_b_json_args" "$_b_val"
      else
        printf '%s\n' "$_b_val"
      fi
    fi
  done
  exit 0
fi

# Validate all positional arguments as decimal i64 values
RAW_ARG_COUNT=$#
for _chk in "$@"; do
  if ! is_i64 "$_chk"; then
    echo "ERR: invalid decimal i64 arg '$_chk'. Hint: gs-run.sh packs decimal ints into i64 LE stdin for compiled ELFs; use --fields k0,k1,... for multi-field out_op results." >&2
    exit 2
  fi
done

if [ -n "$FIELDS_SPEC" ]; then
  if [ "$RES_SCALARS" -lt 1 ]; then
    echo "ERR: --fields requires target ABI with at least 1 scalar (out_op selector)" >&2
    exit 2
  fi
  BASE_MAX=$((RES_SCALARS - 1))
  if [ "$RAW_ARG_COUNT" -gt "$BASE_MAX" ]; then
    echo "ERR: --fields sweeps final out_op scalar; expected at most $BASE_MAX base arg(s) for $APP (got $RAW_ARG_COUNT)." >&2
    exit 2
  fi
  BASE_ARGS=""
  BASE_JSON_ARGS=""
  COUNT=0
  for a in "$@"; do
    BASE_ARGS="$BASE_ARGS $a"
    if [ -n "$BASE_JSON_ARGS" ]; then BASE_JSON_ARGS="$BASE_JSON_ARGS,$a"; else BASE_JSON_ARGS="$a"; fi
    COUNT=$((COUNT + 1))
  done
  while [ "$COUNT" -lt "$BASE_MAX" ]; do
    BASE_ARGS="$BASE_ARGS 0"
    if [ -n "$BASE_JSON_ARGS" ]; then BASE_JSON_ARGS="$BASE_JSON_ARGS,0"; else BASE_JSON_ARGS="0"; fi
    COUNT=$((COUNT + 1))
  done
  TMP_IN="$TMP_DIR/in.bin"
  FIELDS_JSON=""
  FIELD_IDX=0
  _rem="$FIELDS_SPEC"
  while :; do
    case "$_rem" in
      *,*)
        _fk=${_rem%%,*}
        _rem=${_rem#*,}
        _more=1
        ;;
      *)
        _fk="$_rem"
        _rem=""
        _more=0
        ;;
    esac
    if [ -z "$_fk" ]; then
      echo "ERR: --fields contains an empty field name; use comma-separated names (e.g. status,total,rem)" >&2
      exit 2
    fi
    # shellcheck disable=SC2086
    pack_i64 $BASE_ARGS "$FIELD_IDX" > "$TMP_IN"
    _val=$(run_app_elf "$RES_ELF" < "$TMP_IN" | unpack_i64)
    if [ "$OUT_JSON" = "1" ]; then
      _ek=$(json_escape "$_fk")
      if [ -n "$FIELDS_JSON" ]; then FIELDS_JSON="$FIELDS_JSON,\"$_ek\":$_val"; else FIELDS_JSON="\"$_ek\":$_val"; fi
    else
      printf '%s=%s\n' "$_fk" "$_val"
    fi
    FIELD_IDX=$((FIELD_IDX + 1))
    [ "$_more" = "1" ] || break
  done
  if [ "$OUT_JSON" = "1" ]; then
    _ea=$(json_escape "$APP")
    printf '{"app":"%s","abi_scalars":%s,"base_args":[%s],"fields":{%s},"rc":0}\n' "$_ea" "$RES_SCALARS" "$BASE_JSON_ARGS" "$FIELDS_JSON"
  fi
  exit 0
fi

if [ "$RAW_ARG_COUNT" -gt "$RES_SCALARS" ]; then
  echo "HINT: $APP accepts $RES_SCALARS i64 arg(s), ignoring $((RAW_ARG_COUNT - RES_SCALARS)) extra arg(s)." >&2
elif [ "$RAW_ARG_COUNT" -eq 0 ] && [ "$RES_SCALARS" -gt 0 ]; then
  echo "HINT: $APP expects $RES_SCALARS i64 arg(s); padding with 0 (pass decimal ints or use --fields k0,k1,...)." >&2
fi

ARGS=""
JSON_ARGS=""
COUNT=0
for a in "$@"; do
  [ "$COUNT" -lt "$RES_SCALARS" ] || break
  ARGS="$ARGS $a"
  if [ -n "$JSON_ARGS" ]; then JSON_ARGS="$JSON_ARGS,$a"; else JSON_ARGS="$a"; fi
  COUNT=$((COUNT + 1))
done
while [ "$COUNT" -lt "$RES_SCALARS" ]; do
  ARGS="$ARGS 0"
  if [ -n "$JSON_ARGS" ]; then JSON_ARGS="$JSON_ARGS,0"; else JSON_ARGS="0"; fi
  COUNT=$((COUNT + 1))
done

TMP_IN="$TMP_DIR/in.bin"
# shellcheck disable=SC2086
if [ -n "$ARGS" ]; then pack_i64 $ARGS > "$TMP_IN"; else : > "$TMP_IN"; fi
RES_VAL=$(run_app_elf "$RES_ELF" < "$TMP_IN" | unpack_i64)
if [ "$OUT_JSON" = "1" ]; then
  _ea=$(json_escape "$APP")
  printf '{"app":"%s","abi_scalars":%s,"args":[%s],"result":%s,"rc":0}\n' "$_ea" "$RES_SCALARS" "$JSON_ARGS" "$RES_VAL"
else
  printf '%s\n' "$RES_VAL"
fi

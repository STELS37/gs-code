#!/bin/sh
# Pure-GS Zero-Dependency Universal App Runner & Benchmark CLI v2
# (0 Python, 0 Node, 0 awk, 0 libc, 0 /tmp scratch, 1-fork ELF64 guard)
# Usage:
#   sh scripts/gs-run.sh --list
#   sh scripts/gs-run.sh --smoke
#   sh scripts/gs-run.sh --bench [iterations]
#   sh scripts/gs-run.sh <app> [i64_arg1 i64_arg2 ...]
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
cd "$ROOT"
PURE_DIR="$ROOT/selfhost-pure-gs"
APPS_DIR="$ROOT/apps/pure-gs"
GEN_DIR="$PURE_DIR/gen"
LAUNCHER="$PURE_DIR/bin/gs_launcher_p2.elf"
DRIVER_ELF="$PURE_DIR/bin/gs_driver_p3.elf"
GUARD_ELF="$PURE_DIR/bin/gs_elf64_guard.elf"
CACHE_DIR="$ROOT/.gs-cache"

FS_OPS=$(resolve_elf gs_fs_ops.elf || true)
MKTEMP=$(resolve_elf gs_mktemp.elf || true)
CORE_UTIL=$(resolve_elf gs_core_util.elf || true)
if [ -n "$FS_OPS" ]; then "$FS_OPS" mkdir -p "$CACHE_DIR"; else mkdir -p "$CACHE_DIR"; fi
if [ -n "$MKTEMP" ]; then TMP_DIR=$("$MKTEMP" -d "$CACHE_DIR/.run.XXXXXX"); else TMP_DIR=$(mktemp -d "$CACHE_DIR/.run.XXXXXX"); fi
trap 'if [ -n "${FS_OPS:-}" ]; then "$FS_OPS" rm -rf "$TMP_DIR"; else rm -rf "$TMP_DIR"; fi' EXIT

sha256_file() {
  _s=$(resolve_elf gs_sha256.elf || true); if [ -n "$_s" ]; then set -- $("$_s" "$1"); else set -- $(sha256sum "$1"); fi
  printf '%s\n' "$1"
}

sha256_stdin() {
  _s=$(resolve_elf gs_sha256.elf || true); if [ -n "$_s" ]; then set -- $("$_s"); else set -- $(sha256sum); fi
  printf '%s\n' "$1"
}

PACK_LE="$PURE_DIR/bin/gs_pack_le.elf"
ENV_EXEC="$PURE_DIR/bin/gs_env_exec.elf"
pack_i64() { "$PACK_LE" u64 "$@"; }

OD_READ_ELF="$PURE_DIR/bin/gs_od_read.elf"

unpack_i64() {
  set -- $("$OD_READ_ELF" i64); printf '%s' "$1"
}

check_zero_libc_elf64() {
  [ -f "$1" ] || return 1
  if [ -x "$DRIVER_ELF" ]; then
    "$ENV_EXEC" "$DRIVER_ELF" --check-elf64 "$1" >/dev/null 2>&1 && return 0 || return 1
  fi
  [ -x "$GUARD_ELF" ] || return 1
  set -- $("$OD_READ_ELF" u2 "$1" 236 2>/dev/null)
  [ $# -ge 118 ] || return 1
  hdr=$("$MKTEMP" "$TMP_DIR/hdr.XXXXXX")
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
  g_rc=$("$ENV_EXEC" "$GUARD_ELF" < "$hdr" | unpack_i64)
  "$FS_OPS" rm -f "$hdr"
  [ "$g_rc" = "0" ] && return 0 || return 1
}

DETECT_SCALARS_ELF="$PURE_DIR/bin/gs_detect_scalars.elf"
detect_scalars() {
  [ -x "$DETECT_SCALARS_ELF" ] || { echo "ERR: missing $DETECT_SCALARS_ELF" >&2; return 1; }
  "$DETECT_SCALARS_ELF" "$1"
}

resolve_app_elf() {
  gs_src="$1"
  snap=$("$MKTEMP" "$TMP_DIR/snap.XXXXXX")
  _has_imp=0
  while IFS= read -r _il || [ -n "$_il" ]; do
    _ilt=${_il#"${_il%%[![:space:]]*}"}
    case "$_ilt" in 'import '*) _has_imp=1; break ;; esac
  done < "$gs_src"
  if [ "$_has_imp" = "1" ]; then
    : > "$snap"
    _dep_file=$("$MKTEMP" "$TMP_DIR/deps.XXXXXX")
    "$ROOT/scripts/pure-gs/gs_build.elf" --list-deps "$gs_src" > "$_dep_file" || { "$FS_OPS" rm -f "$_dep_file" "$snap"; echo "ERR: import resolution failed" >&2; return 1; }
    printf '%s\n' "$gs_src" >> "$_dep_file"
    while IFS= read -r _df || [ -n "$_df" ]; do
      [ -n "$_df" ] || continue
      while IFS= read -r _dl || [ -n "$_dl" ]; do
        _dlt=${_dl#"${_dl%%[![:space:]]*}"}
        case "$_dlt" in 'import '*) continue ;; esac
        printf '%s\n' "$_dl" >> "$snap"
      done < "$_df"
    done < "$_dep_file"
    "$FS_OPS" rm -f "$_dep_file"
  else
    "$FS_OPS" cp -f "$gs_src" "$snap"
  fi
  src_h=$(sha256_file "$snap")
  abi_cache="$CACHE_DIR/sh_abi_$src_h.txt"
  if [ -f "$abi_cache" ]; then
    IFS= read -r RES_SCALARS < "$abi_cache"
  else
    RES_SCALARS=$(detect_scalars "$snap")
    tmp_abi=$("$MKTEMP" "$TMP_DIR/abi.XXXXXX")
    printf '%s\n' "$RES_SCALARS" > "$tmp_abi" && "$FS_OPS" mv -f "$tmp_abi" "$abi_cache"
  fi
  cas_key=$(printf '%s|%s|%s' "$TC_FP" "$src_h" "$RES_SCALARS" | sha256_stdin)
  RES_ELF="$CACHE_DIR/sh_app_$cas_key.elf"
  if [ ! -x "$RES_ELF" ] || ! check_zero_libc_elf64 "$RES_ELF"; then
    "$FS_OPS" rm -f "$RES_ELF"
    tmp_elf=$("$MKTEMP" "$TMP_DIR/elf.XXXXXX")
    if [ -x "$DRIVER_ELF" ]; then
      "$ENV_EXEC" "$DRIVER_ELF" --det-compile "$snap" "$tmp_elf" --ordinal -1 --regions 0 --scalars "$RES_SCALARS" --bool-mask 0 --scalar-result >/dev/null || { "$FS_OPS" rm -f "$tmp_elf" "$snap"; echo "ERR: gs_driver_p3.elf --det-compile failed" >&2; return 1; }
    else
      "$ENV_EXEC" -e GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$snap" "$tmp_elf" --ordinal -1 --regions 0 --scalars "$RES_SCALARS" --bool-mask 0 --scalar-result
      check_zero_libc_elf64 "$tmp_elf" || { "$FS_OPS" rm -f "$tmp_elf" "$snap"; echo "ERR: invalid ELF64" >&2; return 1; }
    fi
    "$FS_OPS" chmod 755 "$tmp_elf"
    "$FS_OPS" mv -f "$tmp_elf" "$RES_ELF"
  fi
  "$FS_OPS" rm -f "$snap"
}

if [ $# -lt 1 ]; then
  echo "Usage: $0 --list | --smoke | --bench [N] | <app> [i64_args...]" >&2
  exit 2
fi

case "$1" in
  *.elf) TC_FP="" ;;
  *) TC_FP=$("$ROOT/selfhost-pure-gs/bin/gs_sha256.elf" "$LAUNCHER" "$GEN_DIR"/*.elf "$GEN_DIR"/native-record-instruction-atlas.s32 | sha256_stdin) ;;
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
      sz=$("$CORE_UTIL" size "$cas_elf")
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
      "$CORE_UTIL" dd if=/dev/zero bs=8 count="$RES_SCALARS" of="$z_in" 2>/dev/null
      z1=$("$ENV_EXEC" "$RES_ELF" < "$z_in" | unpack_i64)
      z2=$("$ENV_EXEC" "$RES_ELF" < "$z_in" | unpack_i64)
      [ -n "$z1" ] && [ "$z1" = "$z2" ] || exit 1
      nz_args=""; i=1
      while [ "$i" -le "$RES_SCALARS" ]; do nz_args="$nz_args $i"; i=$((i + 1)); done
      nz_in="$TMP_DIR/smoke_nz_$app.in"
      # shellcheck disable=SC2086
      pack_i64 $nz_args > "$nz_in"
      n1=$("$ENV_EXEC" "$RES_ELF" < "$nz_in" | unpack_i64)
      n2=$("$ENV_EXEC" "$RES_ELF" < "$nz_in" | unpack_i64)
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
    "$CORE_UTIL" dd if=/dev/zero bs=8 count="$RES_SCALARS" of="$z_in" 2>/dev/null
    CLOCK_MS_ELF=$(resolve_elf gs_clock_ms.elf || true)
    [ -x "$CLOCK_MS_ELF" ] || { echo "ERR: missing $CLOCK_MS_ELF" >&2; exit 1; }
    t0=$("$CLOCK_MS_ELF")
    i=0
    while [ "$i" -lt "$ITERS" ]; do
      "$ENV_EXEC" "$RES_ELF" < "$z_in" >/dev/null
      i=$((i + 1))
    done
    t1=$("$CLOCK_MS_ELF")
    dt=$((t1 - t0))
    [ "$dt" -le 0 ] && dt=1
    ops=$(( (ITERS * 1000) / dt ))
    printf 'BENCH_%s\titers=%s\twall=%sms\tops_per_sec=%s\n' "$app" "$ITERS" "$dt" "$ops"
  done
  exit 0
fi

APP="$1"
shift
case "$APP" in
  *.elf)
    [ -f "$APP" ] || { echo "ERR: elf not found: $APP" >&2; exit 2; }
    check_zero_libc_elf64 "$APP" || { echo "ERR: invalid zero-libc ELF64: $APP" >&2; exit 1; }
    RES_ELF="$APP"
    RES_SCALARS="$#"
    ;;
  *.gs)
    [ -f "$APP" ] || { echo "ERR: gs file not found: $APP" >&2; exit 2; }
    resolve_app_elf "$APP"
    ;;
  *)
    GS_FILE="$APPS_DIR/$APP/main.gs"
    [ -f "$GS_FILE" ] || { echo "ERR: app not found: $APP ($GS_FILE)" >&2; exit 2; }
    resolve_app_elf "$GS_FILE"
    ;;
esac

ARGS=""
COUNT=0
for a in "$@"; do
  [ "$COUNT" -lt "$RES_SCALARS" ] || break
  ARGS="$ARGS $a"
  COUNT=$((COUNT + 1))
done
while [ "$COUNT" -lt "$RES_SCALARS" ]; do
  ARGS="$ARGS 0"
  COUNT=$((COUNT + 1))
done

TMP_IN="$TMP_DIR/in.bin"
# shellcheck disable=SC2086
if [ -n "$ARGS" ]; then pack_i64 $ARGS > "$TMP_IN"; else : > "$TMP_IN"; fi
"$ENV_EXEC" "$RES_ELF" < "$TMP_IN" | unpack_i64
printf '\n'

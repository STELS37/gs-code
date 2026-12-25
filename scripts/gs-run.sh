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
PURE_DIR="$ROOT/selfhost-pure-gs"
APPS_DIR="$ROOT/apps/pure-gs"
GEN_DIR="$PURE_DIR/gen"
LAUNCHER="$PURE_DIR/bin/gs_launcher_p2.elf"
GUARD_ELF="$PURE_DIR/bin/gs_elf64_guard.elf"
CACHE_DIR="$ROOT/.gs-cache"

FS_OPS="$ROOT/selfhost-pure-gs/bin/gs_fs_ops.elf"
MKTEMP="$ROOT/selfhost-pure-gs/bin/gs_mktemp.elf"
CORE_UTIL="$ROOT/selfhost-pure-gs/bin/gs_core_util.elf"
"$FS_OPS" mkdir -p "$CACHE_DIR"
TMP_DIR=$("$MKTEMP" -d "$CACHE_DIR/.run.XXXXXX")
trap '"$FS_OPS" rm -rf "$TMP_DIR"' EXIT

sha256_file() {
  set -- $("$ROOT/selfhost-pure-gs/bin/gs_sha256.elf" "$1")
  printf '%s\n' "$1"
}

sha256_stdin() {
  set -- $("$ROOT/selfhost-pure-gs/bin/gs_sha256.elf")
  printf '%s\n' "$1"
}

pack_i64() {
  for v in "$@"; do
    n="$v"
    if [ "$n" -lt 0 ]; then
      b0=$(( (n + 256) & 255 ))
      printf "\\$(printf '%03o' "$b0")\\377\\377\\377\\377\\377\\377\\377"
    else
      b0=$(( n & 255 )); n=$(( n >> 8 ))
      b1=$(( n & 255 )); n=$(( n >> 8 ))
      b2=$(( n & 255 )); n=$(( n >> 8 ))
      b3=$(( n & 255 )); n=$(( n >> 8 ))
      b4=$(( n & 255 )); n=$(( n >> 8 ))
      b5=$(( n & 255 )); n=$(( n >> 8 ))
      b6=$(( n & 255 )); n=$(( n >> 8 ))
      b7=$(( n & 255 ))
      printf "\\$(printf '%03o' "$b0")\\$(printf '%03o' "$b1")\\$(printf '%03o' "$b2")\\$(printf '%03o' "$b3")\\$(printf '%03o' "$b4")\\$(printf '%03o' "$b5")\\$(printf '%03o' "$b6")\\$(printf '%03o' "$b7")"
    fi
  done
}

OD_READ_ELF="$PURE_DIR/bin/gs_od_read.elf"

unpack_i64() {
  set -- $("$OD_READ_ELF" i64); printf '%s' "$1"
}

check_zero_libc_elf64() {
  [ -f "$1" ] && [ -x "$GUARD_ELF" ] || return 1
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
  g_rc=$(env -i PATH="" "$GUARD_ELF" < "$hdr" | unpack_i64)
  "$FS_OPS" rm -f "$hdr"
  [ "$g_rc" = "0" ] && return 0 || return 1
}

detect_scalars() {
  sig=''
  _in_fn=0
  _buf=''
  while IFS= read -r _ln || [ -n "$_ln" ]; do
    _t=${_ln#"${_ln%%[![:space:]]*}"}
    case "$_t" in
      '//'*|'') continue ;;
      'fn '*|'fn	'*) _in_fn=1; _buf="$_t" ;;
      *) [ "$_in_fn" = "1" ] && _buf="$_buf $_t" ;;
    esac
    if [ "$_in_fn" = "1" ]; then
      case "$_buf" in
        *'('*')'*'->'*) sig="$_buf"; _in_fn=0; _buf='' ;;
      esac
    fi
  done < "$1"
  params="${sig#*(}"
  params="${params%%)*}"
  _oifs=$IFS; IFS=$(printf ' \t\r\n'); set -f; _po=''; for _t in $params; do _po="$_po$_t"; done; set +f; IFS=$_oifs; params=$_po
  if [ -z "$params" ]; then
    printf '0\n'
    return 0
  fi
  n=1
  rest="$params"
  while :; do
    case "$rest" in
      *,*) n=$((n + 1)); rest="${rest#*,}" ;;
      *) break ;;
    esac
  done
  printf '%s\n' "$n"
}

resolve_app_elf() {
  gs_src="$1"
  snap=$("$MKTEMP" "$TMP_DIR/snap.XXXXXX")
  "$FS_OPS" cp -f "$gs_src" "$snap"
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
    env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$snap" "$tmp_elf" --ordinal -1 --regions 0 --scalars "$RES_SCALARS" --bool-mask 0 --scalar-result
    check_zero_libc_elf64 "$tmp_elf" || { "$FS_OPS" rm -f "$tmp_elf" "$snap"; echo "ERR: invalid ELF64" >&2; return 1; }
    "$FS_OPS" chmod 755 "$tmp_elf"
    "$FS_OPS" mv -f "$tmp_elf" "$RES_ELF"
  fi
  "$FS_OPS" rm -f "$snap"
}

if [ $# -lt 1 ]; then
  echo "Usage: $0 --list | --smoke | --bench [N] | <app> [i64_args...]" >&2
  exit 2
fi

TC_FP=$("$ROOT/selfhost-pure-gs/bin/gs_sha256.elf" "$LAUNCHER" "$GEN_DIR"/*.elf "$GEN_DIR"/native-record-instruction-atlas.s32 | sha256_stdin)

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
      z1=$(env -i PATH="" "$RES_ELF" < "$z_in" | unpack_i64)
      z2=$(env -i PATH="" "$RES_ELF" < "$z_in" | unpack_i64)
      [ -n "$z1" ] && [ "$z1" = "$z2" ] || exit 1
      nz_args=""; i=1
      while [ "$i" -le "$RES_SCALARS" ]; do nz_args="$nz_args $i"; i=$((i + 1)); done
      nz_in="$TMP_DIR/smoke_nz_$app.in"
      # shellcheck disable=SC2086
      pack_i64 $nz_args > "$nz_in"
      n1=$(env -i PATH="" "$RES_ELF" < "$nz_in" | unpack_i64)
      n2=$(env -i PATH="" "$RES_ELF" < "$nz_in" | unpack_i64)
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
    CLOCK_MS_ELF="$ROOT/selfhost-pure-gs/bin/gs_clock_ms.elf"
    if [ -x "$CLOCK_MS_ELF" ]; then
      t0=$("$CLOCK_MS_ELF")
    else
      t0=$(date +%s%3N)
    fi
    i=0
    while [ "$i" -lt "$ITERS" ]; do
      env -i PATH="" "$RES_ELF" < "$z_in" >/dev/null
      i=$((i + 1))
    done
    if [ -x "$CLOCK_MS_ELF" ]; then
      t1=$("$CLOCK_MS_ELF")
    else
      t1=$(date +%s%3N)
    fi
    dt=$((t1 - t0))
    [ "$dt" -le 0 ] && dt=1
    ops=$(( (ITERS * 1000) / dt ))
    printf 'BENCH_%s\titers=%s\twall=%sms\tops_per_sec=%s\n' "$app" "$ITERS" "$dt" "$ops"
  done
  exit 0
fi

APP="$1"
shift
GS_FILE="$APPS_DIR/$APP/main.gs"
[ -f "$GS_FILE" ] || { echo "ERR: app not found: $APP ($GS_FILE)" >&2; exit 2; }

resolve_app_elf "$GS_FILE"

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
pack_i64 $ARGS > "$TMP_IN"
env -i PATH="" "$RES_ELF" < "$TMP_IN" | unpack_i64
printf '\n'

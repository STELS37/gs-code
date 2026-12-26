#!/bin/sh
# Pure-POSIX branchless/worktree-free build driver composing:
#   - tools/gs-symbol-store/gs_symstore_cas.elf (content-addressed .sym CAS shards)
#   - selfhost-pure-gs/bin/gs_driver_p3.elf (256-dep deterministic zero-libc compiler)
#
# Usage:
#   scripts/gs-symstore-build.sh init <store_dir>
#   scripts/gs-symstore-build.sh ingest-std <store_dir>
#   scripts/gs-symstore-build.sh build <store_dir> <entry.gs> <out.elf> [driver flags...]
#   scripts/gs-symstore-build.sh verify

set -eu

SCRIPT_DIR="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(_dp="$SCRIPT_DIR"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)"
CAS="$ROOT_DIR/tools/gs-symbol-store/gs_symstore_cas.elf"
DRIVER="$ROOT_DIR/selfhost-pure-gs/bin/gs_driver_p3.elf"
MANIFEST="$ROOT_DIR/std/manifest.tsv"
BUILD_SH="$SCRIPT_DIR/gs-build.sh"

[ -x "$CAS" ] || { echo "GS_SYMSTORE_BUILD=FAIL missing_cas=$CAS" >&2; exit 1; }
[ -x "$DRIVER" ] || { echo "GS_SYMSTORE_BUILD=FAIL missing_driver=$DRIVER" >&2; exit 1; }

sym_key() {
  # Convert "std/foo-bar" or path to a deterministic CAS symbol name
  _k="${1#/}"; _k="${_k%.gs}"; _out=""; while :; do case "$_k" in */* ) _out="${_out}${_k%%/*}__"; _k="${_k#*/}" ;; * ) _out="${_out}${_k}"; break ;; esac; done; printf '%s' "$_out"
}

sym_key_from_path() {
  _p="$1"
  _rel="${_p#$ROOT_DIR/}"
  _mod=""
  if [ -f "$MANIFEST" ]; then
    _tab="$(printf '\t')"
    while IFS="$_tab" read -r _m _r _rest || [ -n "$_m" ]; do
      if [ "$_r" = "$_rel" ]; then
        _mod="$_m"
        break
      fi
    done < "$MANIFEST"
  fi
  if [ -n "$_mod" ]; then
    sym_key "$_mod"
  else
    sym_key "$_p"
  fi
}

cmd_init() {
  [ "$#" -eq 1 ] || { echo "Usage: $0 init <store_dir>" >&2; exit 2; }
  "$CAS" init "$1"
}

cmd_ingest_std() {
  [ "$#" -eq 1 ] || { echo "Usage: $0 ingest-std <store_dir>" >&2; exit 2; }
  STORE="$1"
  [ -f "$MANIFEST" ] || { echo "GS_SYMSTORE_BUILD=FAIL missing_manifest=$MANIFEST" >&2; exit 1; }
  "$CAS" init "$STORE" >/dev/null
  CNT=0
  while IFS="$(printf '\t')" read -r mod rel _rest; do
    case "$mod" in
      ""|\#*) continue ;;
    esac
    SRC="$ROOT_DIR/$rel"
    [ -f "$SRC" ] || { echo "GS_SYMSTORE_BUILD=FAIL missing_src=$SRC" >&2; exit 1; }
    KEY="$(sym_key "$mod")"
    "$CAS" put "$STORE" "$KEY" "$SRC" --json >/dev/null
    CNT=$((CNT + 1))
  done < "$MANIFEST"
  IDX="$("$CAS" index "$STORE")"
  echo "GS_SYMSTORE_INGEST_STD=PASS modules=$CNT $IDX"
}

cmd_build() {
  [ "$#" -ge 3 ] || { echo "Usage: $0 build <store_dir> <entry.gs> <out.elf> [driver flags...]" >&2; exit 2; }
  STORE="$1"
  ENTRY="$2"
  OUT="$3"
  shift 3
  [ -f "$ENTRY" ] || { echo "GS_SYMSTORE_BUILD=FAIL missing_entry=$ENTRY" >&2; exit 1; }

  WORK="$(mktemp -d "${TMPDIR:-/tmp}/gs-symbuild-XXXXXX")"
  trap 'rm -rf "$WORK"' EXIT

  DEPS="$("$BUILD_SH" --list-deps "$ENTRY")"
  DEP_COUNT=0
  set -- --det-compile "$ENTRY" "$OUT" "$@"
  # Materialize every std/* dep strictly from CAS .sym shards and verify SHA-256
  DEP_LIST_FILE="$WORK/deps.list"
  printf '%s\n' "$DEPS" > "$DEP_LIST_FILE"
  DEP_ARGS_FILE="$WORK/dep_args.txt"
  : > "$DEP_ARGS_FILE"

  # Build command-line --dep flags via materialized shard files
  while IFS= read -r dep_path; do
    [ -n "$dep_path" ] || continue
    KEY="$(sym_key_from_path "$dep_path")"
    EXPECTED_SHA="$("$CAS" get "$STORE" "$KEY" --sha-only)"
    MAT="$WORK/${KEY}.gs"
    "$CAS" get "$STORE" "$KEY" > "$MAT"
    ACTUAL_SHA="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$MAT")"
    if [ "$EXPECTED_SHA" != "$ACTUAL_SHA" ]; then
      echo "GS_SYMSTORE_BUILD=FAIL sha_mismatch symbol=$KEY expected=$EXPECTED_SHA actual=$ACTUAL_SHA" >&2
      exit 1
    fi
    while IFS= read -r _il || [ -n "$_il" ]; do case "$_il" in 'import '*) ;; *) printf '%s\n' "$_il" ;; esac; done < "$MAT" > "$WORK/${KEY}.noimp.gs"
    printf '%s\n' "$WORK/${KEY}.noimp.gs" >> "$DEP_ARGS_FILE"
    DEP_COUNT=$((DEP_COUNT + 1))
  done < "$DEP_LIST_FILE"

  ENTRY_MAT="$WORK/entry_combined.gs"
  while IFS= read -r _il || [ -n "$_il" ]; do case "$_il" in 'import '*) ;; *) printf '%s\n' "$_il" ;; esac; done < "$ENTRY" > "$ENTRY_MAT"
  CMD_SH="$WORK/run_driver.sh"
  {
    printf '%s --compile %s %s' "'$DRIVER'" "'$ENTRY_MAT'" "'$OUT'"
    while IFS= read -r m; do
      printf ' --dep %s' "'$m'"
    done < "$DEP_ARGS_FILE"
    printf ' %s' "$EXTRA_FLAGS"
    printf '\n'
  } > "$CMD_SH"
  (cd "$ROOT_DIR" && sh "$CMD_SH")

  OUT_SHA="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$OUT")"
  OUT_BYTES="$("$SCRIPT_DIR/pure-gs/gs_fsize.elf" "$OUT")"
  echo "GS_SYMSTORE_BUILD=PASS deps=$DEP_COUNT elf=${OUT_BYTES}B sha256=$OUT_SHA"
}

OPS_ORACLE="$ROOT_DIR/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_SYMSTORE_VERIFY=FAIL missing_oracle=$OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
check_zero_libc() {
  _bin="$1"
  _i="$(readelf -lW "$_bin" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$_bin" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$_bin" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "GS_SYMSTORE_VERIFY=FAIL zero_libc_violation bin=$_bin INTERP=$_i DYN=$_d NEEDED=$_n rc=${1:-?} ok=${2:-?}" >&2
    exit 1
  fi
}

cmd_verify() {
  cd "$ROOT_DIR"
  check_zero_libc "$CAS"
  check_zero_libc "$DRIVER"
  mkdir -p "$ROOT_DIR/.gs-cache"
  WORK="$ROOT_DIR/.gs-cache/.gs-symverify-$$"
  rm -rf "$WORK"
  mkdir -p "$WORK"
  trap 'rm -rf "$WORK"' EXIT HUP INT TERM
  STORE="$WORK/cas"
  cmd_ingest_std "$STORE"

  # Build a consumer importing 64 std modules directly via CAS .sym shards (stays under S1 FN_MAX=1024)
  COUNT=0
  {
    printf 'import std/proc\nimport std/url\nimport std/fmt\n'
    COUNT=3
    while IFS="$(printf '\t')" read -r mod _rel _rest; do
      case "$mod" in
        ""|\#*|std/frame-abi|std/frame-envelope|std/proc|std/url|std/fmt) continue ;;
      esac
      [ "$COUNT" -ge 64 ] && break
      printf 'import %s\n' "$mod"
      COUNT=$((COUNT + 1))
    done < "$MANIFEST"
    printf '\nfn symstore_probe(x:int) -> int =\n'
    printf '  std_sys_fork() + std_url_max_len() + std_fmt_hex_nibble(10) + x;\n'
  } > "$WORK/consumer_cas.gs"

  # Pure CAS build (direct driver invocation with every dep materialized & verified from .sym)
  "$CAS" init "$STORE" >/dev/null
  DEP_LIST="$("$BUILD_SH" --list-deps "$WORK/consumer_cas.gs")"
  DEP_LIST_FILE="$WORK/dlist.txt"
  printf '%s\n' "$DEP_LIST" > "$DEP_LIST_FILE"
  DEP_COUNT=0
  DEP_FILES="$WORK/dep_files.txt"
  : > "$DEP_FILES"
  while IFS= read -r dp; do
    [ -n "$dp" ] || continue
    KEY="$(sym_key_from_path "$dp")"
    EXP="$("$CAS" get "$STORE" "$KEY" --sha-only)"
    MAT="$WORK/${KEY}.gs"
    "$CAS" get "$STORE" "$KEY" > "$MAT"
    ACT="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$MAT")"
    [ "$EXP" = "$ACT" ] || { echo "GS_SYMSTORE_VERIFY=FAIL sha_mismatch=$KEY" >&2; exit 1; }
    while IFS= read -r _il || [ -n "$_il" ]; do case "$_il" in 'import '*) ;; *) printf '%s\n' "$_il" ;; esac; done < "$MAT" > "$WORK/${KEY}.noimp.gs"
    printf '%s\n' "$WORK/${KEY}.noimp.gs" >> "$DEP_FILES"
    DEP_COUNT=$((DEP_COUNT + 1))
  done < "$DEP_LIST_FILE"

  [ "$DEP_COUNT" -ge 50 ] || { echo "GS_SYMSTORE_VERIFY=FAIL deps=$DEP_COUNT (<50)" >&2; exit 1; }

  # Strip import lines from entry for gs_driver_p3 explicit --dep compilation
  while IFS= read -r _il || [ -n "$_il" ]; do case "$_il" in 'import '*) ;; *) printf '%s\n' "$_il" ;; esac; done < "$WORK/consumer_cas.gs" > "$WORK/entry_clean.gs"
  RUN1="$WORK/run1.sh"
  RUN2="$WORK/run2.sh"
  {
    printf '%s --compile %s %s' "'$DRIVER'" "'$WORK/entry_clean.gs'" "'$WORK/out1.elf'"
    while IFS= read -r m; do printf ' --dep %s' "'$m'"; done < "$DEP_FILES"
    printf ' --regions 0 --scalars 1 --scalar-result\n'
  } > "$RUN1"
  {
    printf '%s --compile %s %s' "'$DRIVER'" "'$WORK/entry_clean.gs'" "'$WORK/out2.elf'"
    while IFS= read -r m; do printf ' --dep %s' "'$m'"; done < "$DEP_FILES"
    printf ' --regions 0 --scalars 1 --scalar-result\n'
  } > "$RUN2"
  sh "$RUN1"
  sh "$RUN2"

  H1="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK/out1.elf")"
  H2="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK/out2.elf")"
  [ "$H1" = "$H2" ] || { echo "GS_SYMSTORE_VERIFY=FAIL nondeterministic $H1 != $H2" >&2; exit 1; }

  # Run resulting zero-libc ELF64 and verify exact output: 57 + 2048 + 97 ('a') + 100 = 2302
  PACK="$ROOT_DIR/selfhost-pure-gs/bin/gs_pack_le.elf"
  OD="$ROOT_DIR/selfhost-pure-gs/bin/gs_od_read.elf"
  ENV_EXEC="$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf"
  "$PACK" u64 100 | "$ENV_EXEC" "$WORK/out1.elf" > "$WORK/out.bin"
  RES="$("$OD" i64 < "$WORK/out.bin" | { read -r first _rest; printf '%s' "$first"; })"
  EXPECTED=2302
  [ "$RES" = "$EXPECTED" ] || { echo "GS_SYMSTORE_VERIFY=FAIL got=$RES expected=$EXPECTED" >&2; exit 1; }

  echo "GS_SYMSTORE_E2E_BUILD=PASS modules=$COUNT deps=$DEP_COUNT det=true elf=$("$SCRIPT_DIR/pure-gs/gs_fsize.elf" "$WORK/out1.elf")B sha256=$H1 sum=$RES"
}

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 {init|ingest-std|build|verify} ..." >&2
  exit 2
fi

SUB="$1"
shift
case "$SUB" in
  init) cmd_init "$@" ;;
  ingest-std) cmd_ingest_std "$@" ;;
  build)
    STORE="$1"; ENTRY="$2"; OUT="$3"; shift 3
    EXTRA_FLAGS="$*"
    cmd_build "$STORE" "$ENTRY" "$OUT"
    ;;
  verify) cmd_verify ;;
  *) echo "Unknown subcommand: $SUB" >&2; exit 2 ;;
esac

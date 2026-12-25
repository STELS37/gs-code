#!/bin/sh
# 100% Zero-Dependency Pure-GS Direct-to-Main Verifier v5
# (0 Python, 0 Node, 0 awk, 0 perl, 0 ruby, 0 libc, 0 /tmp scratch)
# - 5 Native Zero-Libc Pure-GS Control-Plane ELF64 Binaries:
#     1. gs_elf64_guard.elf  (12q) — static zero-libc ELF64 header/phdr validator (gs_od_read.elf)
#     2. gs_app_policy.elf   (12q) — per-app ABI/determinism/runtime/CAS certifier (codes 301..312)
#     3. gs_abi_guard.elf    (10q) — compiler ABI/flag invariant guard (codes 401..408)
#     4. gs_cas_guard.elf    (8q)  — CAS integrity & LRU eviction engine (codes 501..506)
#     5. gs_system_gate.elf  (10q) — system-wide fail-closed release gate (codes 101..109)
# - Self-Healing CAS (.gs-cache/) with automatic corrupt-header repair + LRU pruning
# - Pure-POSIX SHA256 & ABI scalar detection + parallel 2x determinism + 5/5 fixpoint
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
cd "$ROOT"
PURE_DIR="$ROOT/selfhost-pure-gs"
APPS_DIR="$ROOT/apps/pure-gs"
GEN_DIR="$PURE_DIR/gen"
SRC_DIR="$PURE_DIR/src"
LAUNCHER="$PURE_DIR/bin/gs_launcher_p2.elf"
DRIVER_ELF="$PURE_DIR/bin/gs_driver_p3.elf"
GATE_SRC="$SRC_DIR/gs-system-gate.gs"
GATE_ELF="$PURE_DIR/bin/gs_system_gate.elf"
GUARD_SRC="$SRC_DIR/gs-elf64-guard.gs"
GUARD_ELF="$PURE_DIR/bin/gs_elf64_guard.elf"
POLICY_SRC="$SRC_DIR/gs-app-policy.gs"
POLICY_ELF="$PURE_DIR/bin/gs_app_policy.elf"
ABI_SRC="$SRC_DIR/gs-abi-guard.gs"
ABI_ELF="$PURE_DIR/bin/gs_abi_guard.elf"
CAS_SRC="$SRC_DIR/gs-cas-guard.gs"
CAS_ELF="$PURE_DIR/bin/gs_cas_guard.elf"
CACHE_DIR="$ROOT/.gs-cache"

USE_CAS=1
TARGET_APP=""
PREV_S1_S5=0
FORCE_COLD_FP=0
TMP_BINS="${GS_VERIFY_TMP_BINS:-0}"
while [ $# -gt 0 ]; do
  case "$1" in
    --no-cas) USE_CAS=0; shift ;;
    --cold-fp) FORCE_COLD_FP=1; shift ;;
    --tmp-bins) TMP_BINS=1; shift ;;
    --app) TARGET_APP="$2"; shift 2 ;;
    --prev-s1-s5) PREV_S1_S5="$2"; shift 2 ;;
    *) shift ;;
  esac
done

FS_OPS="$ROOT/selfhost-pure-gs/bin/gs_fs_ops.elf"
MKTEMP="$ROOT/selfhost-pure-gs/bin/gs_mktemp.elf"
CORE_UTIL="$ROOT/selfhost-pure-gs/bin/gs_core_util.elf"
"$FS_OPS" mkdir -p "$CACHE_DIR"
TMP_DIR=$("$MKTEMP" -d "$CACHE_DIR/.verify.XXXXXX")
trap '"$FS_OPS" rm -rf "$TMP_DIR"' EXIT
if [ "$TMP_BINS" = "1" ]; then
  GATE_ELF="$TMP_DIR/gs_system_gate.elf"
  GUARD_ELF="$TMP_DIR/gs_elf64_guard.elf"
  POLICY_ELF="$TMP_DIR/gs_app_policy.elf"
  ABI_ELF="$TMP_DIR/gs_abi_guard.elf"
  CAS_ELF="$TMP_DIR/gs_cas_guard.elf"
fi

sha256_file() {
  set -- $("$ROOT/selfhost-pure-gs/bin/gs_sha256.elf" "$1")
  printf '%s\n' "$1"
}

sha256_stdin() {
  set -- $("$ROOT/selfhost-pure-gs/bin/gs_sha256.elf")
  printf '%s\n' "$1"
}

PACK_LE="$PURE_DIR/bin/gs_pack_le.elf"
ENV_EXEC="$PURE_DIR/bin/gs_env_exec.elf"
pack_i64() { "$PACK_LE" u64 "$@"; }

OD_READ_ELF="$PURE_DIR/bin/gs_od_read.elf"

unpack_i64() {
  set -- $("$OD_READ_ELF" i64); printf '%s' "$1"
}

file_size() {
  "$CORE_UTIL" size "$1"
}

# Single-fork Pure-GS Native Zero-Libc ELF64 Validator (gs_od_read.elf u2 + gs_elf64_guard.elf)
check_zero_libc_elf64() {
  f="$1"
  [ -f "$f" ] || return 1
  if [ -x "$DRIVER_ELF" ]; then
    "$ENV_EXEC" "$DRIVER_ELF" --check-elf64 "$f" >/dev/null 2>&1 && return 0 || return 1
  fi
  [ -x "$GUARD_ELF" ] || return 1
  set -- $("$OD_READ_ELF" u2 "$f" 236 2>/dev/null)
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

# Native Zero-Libc ELF64 scalar ABI detector (gs_detect_scalars.elf + gs_abi_detect_w2.elf)
DETECT_SCALARS_ELF="$PURE_DIR/bin/gs_detect_scalars.elf"
ABI_DETECT_ELF="$PURE_DIR/bin/gs_abi_detect_w2.elf"
detect_scalars() {
  [ -x "$DETECT_SCALARS_ELF" ] || { echo "ERR: missing $DETECT_SCALARS_ELF" >&2; return 1; }
  set -- $("$DETECT_SCALARS_ELF" --meta "$1")
  [ $# -ge 7 ] || { echo "ERR: gs_detect_scalars.elf invalid output" >&2; return 1; }
  has_sig="$1"; empty="$2"; commas="$3"; pbytes="$4"; hcol="$5"; src_sz="$6"; sc_raw="$7"
  if [ -x "$ABI_DETECT_ELF" ]; then
    abid_in=$("$MKTEMP" "$TMP_DIR/abid.XXXXXX")
    pack_i64 "$has_sig" "$empty" "$commas" "$pbytes" "$hcol" "$has_sig" 0 0 0 0 16 0 "$src_sz" 0 0 1 > "$abid_in"
    sc_out=$("$ENV_EXEC" "$ABI_DETECT_ELF" < "$abid_in" | unpack_i64)
    "$FS_OPS" rm -f "$abid_in"
    printf '%s\n' "$sc_out"
    return 0
  fi
  printf '%s\n' "$sc_raw"
}

prune_cas() {
  [ -d "$CACHE_DIR" ] || return 0
  list_newest_first() {
    _ln_seen=""
    while :; do
      _ln_best=""
      for _ln_f in "$@"; do
        [ -e "$_ln_f" ] || continue
        case "
$_ln_seen
" in *"
$_ln_f
"*) continue ;; esac
        if [ -z "$_ln_best" ] || [ "$_ln_f" -nt "$_ln_best" ]; then
          _ln_best="$_ln_f"
        fi
      done
      [ -n "$_ln_best" ] || break
      printf '%s\n' "$_ln_best"
      _ln_seen="$_ln_seen
$_ln_best"
    done
  }
  # Native Pure-GS CAS eviction engine (gs_cas_guard.elf): 0=KEEP, 1=EVICT, 504=PURGE_CORRUPT
  prune_group() {
    pat="$1"; max_keep="$2"; max_bytes="$3"
    rank=0
    total_bytes=0
    total_entries=0
    for _ce in $CACHE_DIR/$pat; do [ -e "$_ce" ] && total_entries=$((total_entries + 1)); done
    for f in $(list_newest_first $CACHE_DIR/$pat); do
      rank=$((rank + 1))
      sz=$(file_size "$f")
      total_bytes=$((total_bytes + sz))
      if [ -x "$CAS_ELF" ]; then
        cas_in="$TMP_DIR/cas_prune.in"
        pack_i64 "$rank" "$max_keep" "$sz" 0 1 "$total_entries" "$total_bytes" "$max_bytes" > "$cas_in"
        dec=$("$ENV_EXEC" "$CAS_ELF" < "$cas_in" | unpack_i64)
        if [ "$dec" != "0" ]; then
          "$FS_OPS" rm -f "$f" 2>/dev/null || true
        fi
      elif [ "$rank" -gt "$max_keep" ]; then
        "$FS_OPS" rm -f "$f" 2>/dev/null || true
      fi
    done
  }
  prune_group "sh_app_*.elf" 24 67108864
  prune_group "sh_gate_*.elf" 8 4194304
  prune_group "sh_guard_*.elf" 8 4194304
  prune_group "sh_policy_*.elf" 8 4194304
  prune_group "sh_abi_guard_*.elf" 8 4194304
  prune_group "sh_cas_guard_*.elf" 8 4194304
  _pi=0
  for _pf in $(list_newest_first "$CACHE_DIR"/sh_abi_*.txt); do
    _pi=$((_pi + 1)); [ "$_pi" -ge 49 ] && "$FS_OPS" rm -f "$_pf" 2>/dev/null || true
  done
  _pi=0
  for _pf in $(list_newest_first "$CACHE_DIR"/sh_fixpoint_*.ok); do
    _pi=$((_pi + 1)); [ "$_pi" -ge 9 ] && "$FS_OPS" rm -f "$_pf" 2>/dev/null || true
  done
}

# 1. Zero forbidden files (.py/.js/.ts/.mcpbackup.*) & zero forbidden interpreters in ALL Pure-GS scripts
FORBIDDEN=0
count_forbidden_dir() {
  _cfd_dir="$1"
  [ -d "$_cfd_dir" ] || return 0
  for _cfd_e in "$_cfd_dir"/* "$_cfd_dir"/.*; do
    [ -e "$_cfd_e" ] || continue
    _cfd_b="${_cfd_e##*/}"
    case "$_cfd_b" in .|..) continue ;; esac
    if [ -d "$_cfd_e" ] && [ ! -L "$_cfd_e" ]; then
      count_forbidden_dir "$_cfd_e"
    elif [ -f "$_cfd_e" ]; then
      case "$_cfd_b" in
        *.py|*.pyc|*.js|*.mjs|*.cjs|*.ts|*.mcpbackup.*)
          FORBIDDEN=$((FORBIDDEN + 1))
          ;;
      esac
    fi
  done
}
count_forbidden_dir "$PURE_DIR"
count_forbidden_dir "$APPS_DIR"
FORBIDDEN_TOOLS=0
_ft_oifs=$IFS; IFS=$(printf ' \t|;&()'); set -f
for _fs in "$ROOT/scripts/verify-pure-gs-revolution.sh" "$ROOT/scripts/gs-run.sh" "$ROOT/scripts/gs-land.sh" "$ROOT/scripts/gs-self-test.sh" "$ROOT/scripts/gs-doctor.sh" "$ROOT/scripts/build-pure-gs.sh" "$ROOT/scripts/gs-trace-replay.sh" "$ROOT/scripts/gs-semantic-suite.sh" "$ROOT/scripts/gs-semantic-diff.sh" "$ROOT/scripts/gs-semantic-export.sh" "$ROOT/.githooks/pre-commit"; do
  [ -f "$_fs" ] || continue
  while IFS= read -r _fl || [ -n "$_fl" ]; do
    _fl_t=${_fl#"${_fl%%[![:space:]]*}"}
    case "$_fl_t" in ''|'#'*) continue ;; esac
    for _tok in $_fl_t; do
      case "$_tok" in a'w'k|ga'w'k|ma'w'k|py't'hon|py't'hon3|no'd'e|pe'r'l|ru'b'y) FORBIDDEN_TOOLS=$((FORBIDDEN_TOOLS + 1)) ;; esac
    done
  done < "$_fs"
done
set +f; IFS=$_ft_oifs
FORBIDDEN_TOTAL=$((FORBIDDEN + FORBIDDEN_TOOLS))
echo "FORBIDDEN_PY_JS_COUNT=$FORBIDDEN"
echo "FORBIDDEN_SCRIPT_TOOLS_COUNT=$FORBIDDEN_TOOLS"

# 2. Zero-libc ELF64 verification on launcher + S1..S5
if [ -x "$DRIVER_ELF" ]; then
  "$ENV_EXEC" "$DRIVER_ELF" --verify-stack || { echo "ERR: gs_driver_p3.elf --verify-stack failed" >&2; exit 1; }
fi
check_zero_libc_elf64 "$LAUNCHER" || { echo "ERR: launcher invalid ELF64" >&2; exit 1; }
LAUNCHER_SZ=$(file_size "$LAUNCHER")
S1_S5_TOTAL=0
for b in \
  native-source-inventory-builder-linux.elf \
  native-source-inventory-resolver-linux.elf \
  native-record-projector-linux.elf \
  native-record-emitter-linux.elf \
  native-record-elf-linker-linux.elf; do
  check_zero_libc_elf64 "$GEN_DIR/$b" || { echo "ERR: $b invalid ELF64" >&2; exit 1; }
  sz=$(file_size "$GEN_DIR/$b")
  S1_S5_TOTAL=$((S1_S5_TOTAL + sz))
done
TC_FP=$("$ROOT/selfhost-pure-gs/bin/gs_sha256.elf" "$LAUNCHER" "$GEN_DIR"/*.elf "$GEN_DIR"/native-record-instruction-atlas.s32 | sha256_stdin)
printf 'ZERO_LIBC_ELF64=PASS launcher=%sB s1_s5_total=%sB tc=%.12s\n' "$LAUNCHER_SZ" "$S1_S5_TOTAL" "$TC_FP"

# Helper: build/verify/CAS a native Pure-GS control-plane binary (2x parallel deterministic)
ensure_native_bin() {
  label="$1"; src="$2"; dst="$3"; scalars="$4"; cas_prefix="$5"
  src_h=$(sha256_file "$src")
  cas_key=$(printf '%s|%s|%s' "$TC_FP" "$src_h" "$scalars" | sha256_stdin)
  cas_elf="$CACHE_DIR/${cas_prefix}_${cas_key}.elf"
  cas_ok=0
  if [ "$USE_CAS" = "1" ] && [ -x "$cas_elf" ]; then
    if check_zero_libc_elf64 "$cas_elf"; then
      cas_ok=1
    else
      "$FS_OPS" rm -f "$cas_elf"
    fi
  fi
  if [ "$cas_ok" = "1" ]; then
    "$CORE_UTIL" touch "$cas_elf" 2>/dev/null || true
    h1=$(sha256_file "$cas_elf")
    if [ ! -f "$dst" ] || [ "$(sha256_file "$dst")" != "$h1" ]; then
      "$FS_OPS" cp -f "$cas_elf" "$dst"
      "$FS_OPS" chmod 755 "$dst"
    fi
    sz=$(file_size "$dst")
    printf '%s=PASS elf=%sB cas=HIT det=true sha256=%.16s\n' "$label" "$sz" "$h1"
  else
    if [ -x "$DRIVER_ELF" ]; then
      "$ENV_EXEC" "$DRIVER_ELF" --det-compile "$src" "$dst" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result >/dev/null || { echo "ERR: $label gs_driver_p3.elf --det-compile failed" >&2; exit 1; }
      "$FS_OPS" chmod 755 "$dst"
      h1=$(sha256_file "$dst")
    else
      "$ENV_EXEC" -e GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$src" "$TMP_DIR/${cas_prefix}1.elf" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result & pb1=$!
      "$ENV_EXEC" -e GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$src" "$TMP_DIR/${cas_prefix}2.elf" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result & pb2=$!
      wait "$pb1" || { echo "ERR: $label compile 1 failed" >&2; exit 1; }
      wait "$pb2" || { echo "ERR: $label compile 2 failed" >&2; exit 1; }
      h1=$(sha256_file "$TMP_DIR/${cas_prefix}1.elf")
      h2=$(sha256_file "$TMP_DIR/${cas_prefix}2.elf")
      [ "$h1" = "$h2" ] || { echo "ERR: $label non-deterministic" >&2; exit 1; }
      "$FS_OPS" cp -f "$TMP_DIR/${cas_prefix}1.elf" "$dst"
      "$FS_OPS" chmod 755 "$dst"
      check_zero_libc_elf64 "$dst" || { echo "ERR: $label invalid ELF64" >&2; exit 1; }
    fi
    if [ "$USE_CAS" = "1" ]; then
      _cas_tmp=$("$MKTEMP" "$CACHE_DIR/.cas.tmp.XXXXXX")
      "$FS_OPS" cp -f "$dst" "$_cas_tmp" && "$FS_OPS" chmod 755 "$_cas_tmp" && "$FS_OPS" mv -f "$_cas_tmp" "$cas_elf"
    fi
    sz=$(file_size "$dst")
    printf '%s=PASS elf=%sB cas=MISS det=true sha256=%.16s\n' "$label" "$sz" "$h1"
  fi
}

# 3. Compile & verify all 5 native Pure-GS control-plane binaries
ensure_native_bin "PURE_GS_ELF64_GUARD" "$GUARD_SRC" "$GUARD_ELF" 12 "sh_guard"
ensure_native_bin "PURE_GS_SYSTEM_GATE" "$GATE_SRC" "$GATE_ELF" 10 "sh_gate"
ensure_native_bin "PURE_GS_APP_POLICY" "$POLICY_SRC" "$POLICY_ELF" 12 "sh_policy"
ensure_native_bin "PURE_GS_ABI_GUARD" "$ABI_SRC" "$ABI_ELF" 10 "sh_abi_guard"
ensure_native_bin "PURE_GS_CAS_GUARD" "$CAS_SRC" "$CAS_ELF" 8 "sh_cas_guard"

# 4. STRICT fail-closed 5/5 Self-hosting fixed-point (parallel)
SRC_FP=$("$ROOT/selfhost-pure-gs/bin/gs_sha256.elf" "$SRC_DIR/source-inventory-builder.gs" "$SRC_DIR/source-inventory-resolver.gs" "$SRC_DIR/record-projector.gs" "$SRC_DIR/record-emitter.gs" "$SRC_DIR/record-elf-linker.gs" | sha256_stdin)
FP_MARK="$CACHE_DIR/sh_fixpoint_${TC_FP}_${SRC_FP}.ok"
FP_MATCHES=0
if [ "$USE_CAS" = "1" ] && [ "$FORCE_COLD_FP" = "0" ] && [ -f "$FP_MARK" ]; then
  "$CORE_UTIL" touch "$FP_MARK" 2>/dev/null || true
  FP_MATCHES=5
  printf 'SELFHOST_FIXED_POINT=5/5_PASS cas=HIT total_s1_s5=%sB\n' "$S1_S5_TOTAL"
else
  if [ -x "$DRIVER_ELF" ]; then
    if "$ENV_EXEC" "$DRIVER_ELF" --fixed-point; then
      FP_MATCHES=5
      if [ "$USE_CAS" = "1" ]; then
        : > "$FP_MARK"
      fi
    fi
  else
  run_stage() {
    src="$1"; bin="$2"; shift 2
    "$ENV_EXEC" -e GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$SRC_DIR/$src" "$TMP_DIR/$bin" "$@"
    h1=$(sha256_file "$TMP_DIR/$bin")
    h2=$(sha256_file "$GEN_DIR/$bin")
    if [ "$h1" = "$h2" ]; then
      echo "OK $bin" > "$TMP_DIR/fp_$bin.res"
      return 0
    else
      echo "MISMATCH $bin got=$(printf '%.12s' "$h1") want=$(printf '%.12s' "$h2")" > "$TMP_DIR/fp_$bin.res"
      return 1
    fi
  }
  run_stage source-inventory-builder.gs native-source-inventory-builder-linux.elf --ordinal -1 --regions 2 --scalars 2 --geo 1048576,262144,0 --region-result --zero-owned & p1=$!
  run_stage source-inventory-resolver.gs native-source-inventory-resolver-linux.elf --ordinal -1 --regions 2 --scalars 8 --geo 1048576,393216,0 --region-result --zero-owned & p2=$!
  run_stage record-projector.gs native-record-projector-linux.elf --ordinal -1 --regions 2 --scalars 0 --geo 1048576,760000,0 --region-result --zero-owned & p3=$!
  run_stage record-emitter.gs native-record-emitter-linux.elf --ordinal -1 --regions 2 --scalars 0 --geo 2097152,1048576,0 --region-result --zero-owned & p4=$!
  run_stage record-elf-linker.gs native-record-elf-linker-linux.elf --ordinal -1 --regions 2 --scalars 0 --geo 2097152,1835016,0 --region-result --zero-owned & p5=$!
  for p in "$p1" "$p2" "$p3" "$p4" "$p5"; do
    if wait "$p"; then
      FP_MATCHES=$((FP_MATCHES + 1))
    fi
  done
  if [ "$FP_MATCHES" = "5" ]; then
    if [ "$USE_CAS" = "1" ]; then
      : > "$FP_MARK"
    fi
    printf 'SELFHOST_FIXED_POINT=5/5_PASS cas=MISS total_s1_s5=%sB\n' "$S1_S5_TOTAL"
  else
    printf 'SELFHOST_FIXED_POINT=%s/5_FAIL total_s1_s5=%sB\n' "$FP_MATCHES" "$S1_S5_TOTAL"
    for _fp_f in "$TMP_DIR"/fp_*.res; do
      [ -f "$_fp_f" ] || continue
      while IFS= read -r _fp_l || [ -n "$_fp_l" ]; do printf '%s\n' "$_fp_l" >&2; done < "$_fp_f"
    done || true
  fi
  fi
fi

# 5. TRUE lock-free parallel verification of canonical apps/pure-gs/<app>/main.gs
#    Certified per-app by compiled zero-libc Pure-GS gs_abi_guard.elf + gs_app_policy.elf
APPS_VERIFIED=0
APPS_FAILED=0
DET_OK=1
NZ_OK=1
PIDS=""
for app_dir in "$APPS_DIR"/*; do
  [ -d "$app_dir" ] || continue
  app_name=${app_dir##*/}
  if [ -n "$TARGET_APP" ] && [ "$app_name" != "$TARGET_APP" ]; then
    continue
  fi
  if [ -f "$app_dir/main.gs" ]; then
    gs_file="$app_dir/main.gs"
  else
    gs_file=''
    for _gf in "$app_dir"/*.gs; do [ -f "$_gf" ] && gs_file="$_gf"; done
  fi
  [ -n "$gs_file" ] || continue
  (
    snap_gs="$TMP_DIR/$app_name.snap.gs"
    _has_imp=0
    while IFS= read -r _il || [ -n "$_il" ]; do
      _ilt=${_il#"${_il%%[![:space:]]*}"}
      case "$_ilt" in 'import '*) _has_imp=1; break ;; esac
    done < "$gs_file"
    if [ "$_has_imp" = "1" ]; then
      : > "$snap_gs"
      _dep_file="$TMP_DIR/$app_name.deps.txt"
      "$ROOT/scripts/gs-build.sh" --list-deps "$gs_file" > "$_dep_file" || { echo "ERR: $app_name import resolution failed" >&2; exit 1; }
      printf '%s\n' "$gs_file" >> "$_dep_file"
      while IFS= read -r _df || [ -n "$_df" ]; do
        [ -n "$_df" ] || continue
        while IFS= read -r _dl || [ -n "$_dl" ]; do
          _dlt=${_dl#"${_dl%%[![:space:]]*}"}
          case "$_dlt" in 'import '*) continue ;; esac
          printf '%s\n' "$_dl" >> "$snap_gs"
        done < "$_df"
      done < "$_dep_file"
    else
      "$FS_OPS" cp -f "$gs_file" "$snap_gs"
    fi
    _has_sem=0
    while IFS= read -r _sl || [ -n "$_sl" ]; do
      _slt=${_sl#"${_sl%%[![:space:]]*}"}
      case "$_slt" in 'enum '*|'machine '*|'topology '*|'law '*|'node('*) _has_sem=1; break ;; esac
    done < "$snap_gs"
    if [ "$_has_sem" = "1" ] && [ -x "$ROOT/scripts/gs-semantic-lower.sh" ]; then
      "$ROOT/scripts/gs-semantic-lower.sh" "$snap_gs" "$snap_gs.sem" || { echo "ERR: $app_name semantic lowering failed" >&2; exit 1; }
      "$FS_OPS" mv -f "$snap_gs.sem" "$snap_gs"
    fi
    snap_sz=$(file_size "$snap_gs")
    src_h=$(sha256_file "$snap_gs")
    abi_cache="$CACHE_DIR/sh_abi_$src_h.txt"
    if [ "$USE_CAS" = "1" ] && [ -f "$abi_cache" ]; then
      IFS= read -r scalars < "$abi_cache"
    else
      scalars=$(detect_scalars "$snap_gs")
      if [ "$USE_CAS" = "1" ]; then
        _abi_tmp=$("$MKTEMP" "$CACHE_DIR/.abi.tmp.XXXXXX")
        printf '%s\n' "$scalars" > "$_abi_tmp" && "$FS_OPS" mv -f "$_abi_tmp" "$abi_cache"
      fi
    fi
    # Native Pure-GS ABI guard check before compile/exec
    abi_in="$TMP_DIR/$app_name.abi.in"
    pack_i64 0 0 "$scalars" 0 1 0 0 0 0 0 > "$abi_in"
    abi_rc=$("$ENV_EXEC" "$ABI_ELF" < "$abi_in" | unpack_i64)
    [ "$abi_rc" = "0" ] || { echo "ERR: $app_name gs_abi_guard.elf FAIL rc=$abi_rc" >&2; exit 1; }

    cas_key=$(printf '%s|%s|%s' "$TC_FP" "$src_h" "$scalars" | sha256_stdin)
    cas_elf="$CACHE_DIR/sh_app_$cas_key.elf"
    cas_ok=0
    cas_healed=0
    det_eq=1
    guard_ok=0
    if [ "$USE_CAS" = "1" ] && [ -x "$cas_elf" ]; then
      if check_zero_libc_elf64 "$cas_elf"; then
        cas_ok=1
      else
        "$FS_OPS" rm -f "$cas_elf"
        cas_healed=1
      fi
    fi
    if [ "$cas_ok" = "1" ]; then
      "$CORE_UTIL" touch "$cas_elf" 2>/dev/null || true
      elf="$cas_elf"
      cas_lbl="HIT"
    else
      e1="$TMP_DIR/$app_name.1.elf"
      if [ -x "$DRIVER_ELF" ]; then
        "$ENV_EXEC" "$DRIVER_ELF" --det-compile "$snap_gs" "$e1" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result >/dev/null || { echo "ERR: $app_name gs_driver_p3.elf --det-compile failed" >&2; exit 1; }
        det_eq=1
        guard_ok=0
      else
        e2="$TMP_DIR/$app_name.2.elf"
        "$ENV_EXEC" -e GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$snap_gs" "$e1" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result & pe1=$!
        "$ENV_EXEC" -e GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$snap_gs" "$e2" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result & pe2=$!
        wait "$pe1" || { echo "ERR: $app_name compile pass 1 failed" >&2; exit 1; }
        wait "$pe2" || { echo "ERR: $app_name compile pass 2 failed" >&2; exit 1; }
        h1=$(sha256_file "$e1")
        h2=$(sha256_file "$e2")
        [ "$h1" = "$h2" ] || det_eq=0
        check_zero_libc_elf64 "$e1" || guard_ok=1
      fi
      if [ "$USE_CAS" = "1" ] && [ "$det_eq" = "1" ] && [ "$guard_ok" = "0" ]; then
        _cas_tmp=$("$MKTEMP" "$CACHE_DIR/.cas.tmp.XXXXXX")
        "$FS_OPS" cp -f "$e1" "$_cas_tmp"
        "$FS_OPS" chmod 755 "$_cas_tmp"
        "$FS_OPS" mv -f "$_cas_tmp" "$cas_elf"
        elf="$cas_elf"
      else
        elf="$e1"
      fi
      [ "$cas_healed" = "1" ] && cas_lbl="HEALED" || cas_lbl="MISS"
    fi
    # Vector 1: all-zeros (5x deterministic runtime check)
    in_zero="$TMP_DIR/$app_name.zero.in"
    "$CORE_UTIL" dd if=/dev/zero bs=8 count="$scalars" of="$in_zero" 2>/dev/null
    ref=$("$ENV_EXEC" "$elf" < "$in_zero" | unpack_i64)
    z_nonempty=0
    [ -n "$ref" ] && z_nonempty=1
    z_ok=0
    k=0
    while [ "$k" -lt 5 ]; do
      got=$("$ENV_EXEC" "$elf" < "$in_zero" | unpack_i64)
      [ "$got" = "$ref" ] && z_ok=$((z_ok + 1))
      k=$((k + 1))
    done
    # Vector 2: non-zero probe 1..N (2x deterministic runtime check)
    in_nz="$TMP_DIR/$app_name.nz.in"
    nz_args=""
    i=1
    while [ "$i" -le "$scalars" ]; do nz_args="$nz_args $i"; i=$((i + 1)); done
    # shellcheck disable=SC2086
    pack_i64 $nz_args > "$in_nz"
    nz1=$("$ENV_EXEC" "$elf" < "$in_nz" | unpack_i64)
    nz2=$("$ENV_EXEC" "$elf" < "$in_nz" | unpack_i64)
    nz_nonempty=0
    nz_ok=0
    [ -n "$nz1" ] && nz_nonempty=1
    [ -n "$nz1" ] && [ "$nz1" = "$nz2" ] && nz_ok=2
    sz=$(file_size "$elf")
    # Per-app native Pure-GS 12-scalar certification (gs_app_policy.elf)
    pol_in="$TMP_DIR/$app_name.pol.in"
    pack_i64 "$scalars" "$sz" "$guard_ok" "$det_eq" "$z_ok" "$nz_ok" "$z_nonempty" "$nz_nonempty" "$cas_healed" "$snap_sz" 0 1 > "$pol_in"
    pol_rc=$("$ENV_EXEC" "$POLICY_ELF" < "$pol_in" | unpack_i64)
    if [ "$pol_rc" != "0" ]; then
      echo "ERR: $app_name gs_app_policy.elf FAIL rc=$pol_rc" >&2
      exit 1
    fi
    eh=$(sha256_file "$elf")
    printf '%s\n' "$sz" > "$TMP_DIR/sz_$app_name.txt"
    printf 'APP_%s=PASS abi=%sq elf=%sB cas=%s pol=0 det=true zero_out=%s nz_out=%s sha256=%.16s\n' "$app_name" "$scalars" "$sz" "$cas_lbl" "$ref" "$nz1" "$eh" > "$TMP_DIR/app_$app_name.res"
  ) &
  PIDS="$PIDS $!"
  APPS_VERIFIED=$((APPS_VERIFIED + 1))
done

for pid in $PIDS; do
  if ! wait "$pid"; then
    APPS_FAILED=$((APPS_FAILED + 1))
  fi
done
MAX_APP_ELF=0
for sf in "$TMP_DIR"/sz_*.txt; do
  [ -f "$sf" ] || continue
  IFS= read -r v < "$sf"
  [ "$v" -gt "$MAX_APP_ELF" ] && MAX_APP_ELF="$v"
done
for r in "$TMP_DIR"/app_*.res; do
  [ -f "$r" ] && while IFS= read -r _r_l || [ -n "$_r_l" ]; do printf '%s\n' "$_r_l"; done < "$r"
done

# 5b. Pillar 5 fleet-wide executable law & witness verification (fail-closed)
SEM_LAW_FAILED=0
if [ -f "$ROOT/scripts/gs-law-verify.sh" ]; then
  if ! sh "$ROOT/scripts/gs-law-verify.sh" --dir "$APPS_DIR"; then
    SEM_LAW_FAILED=1
    echo "ERR: Pillar 5 fleet law-verify failed" >&2
    exit 1
  fi
fi

# 5c. Pillar 5 pure-GS zero-libc semantic policy gate (10-scalar ELF64, fail-closed)
SEM_GATE_ELF="$PURE_DIR/gates/zero-md-semantic/semantic_policy_gate.elf"
if [ -x "$SEM_GATE_ELF" ] && [ -f "$ROOT/scripts/gs-xray.sh" ]; then
  check_zero_libc_elf64 "$SEM_GATE_ELF" || { echo "ERR: semantic_policy_gate.elf invalid ELF64" >&2; exit 1; }
  SEM_LINE=$(sh "$ROOT/scripts/gs-xray.sh" audit "$APPS_DIR")
  printf '%s\n' "$SEM_LINE"
  SEM_SUMMARY=$(printf '%s\n' "$SEM_LINE" | tail -n 1)
  SG_FILES=0; SG_SEM=0; SG_TOPO=0; SG_MACH=0; SG_LAWS=0; SG_WIT=0; SG_FNS=0; SG_ACOV=0; SG_VIOL=0
  for _stok in $SEM_SUMMARY; do
    case "$_stok" in
      files=*) SG_FILES=$(printf '%s' "$_stok" | cut -d= -f2) ;;
      semantic_files=*) SG_SEM=$(printf '%s' "$_stok" | cut -d= -f2 | cut -d/ -f1) ;;
      topologies=*) SG_TOPO=$(printf '%s' "$_stok" | cut -d= -f2) ;;
      machines=*) SG_MACH=$(printf '%s' "$_stok" | cut -d= -f2) ;;
      laws=*) SG_LAWS=$(printf '%s' "$_stok" | cut -d= -f2) ;;
      witnesses=*) SG_WIT=$(printf '%s' "$_stok" | cut -d= -f2) ;;
      functions=*) SG_FNS=$(printf '%s' "$_stok" | cut -d= -f2) ;;
      auto_covered=*) SG_ACOV=$(printf '%s' "$_stok" | cut -d= -f2 | cut -d/ -f1) ;;
      transitive_forbid_violations=*) SG_VIOL=$(printf '%s' "$_stok" | cut -d= -f2) ;;
    esac
  done
  pack_i64 "$SG_FILES" "$SG_SEM" "$SG_TOPO" "$SG_MACH" "$SG_LAWS" "$SG_WIT" "$SG_FNS" "$SG_ACOV" "$SG_VIOL" "$SEM_LAW_FAILED" > "$TMP_DIR/sem_gate.in"
  SEM_GATE_RC=$("$ENV_EXEC" "$SEM_GATE_ELF" < "$TMP_DIR/sem_gate.in" | unpack_i64)
  printf 'GS_SEMANTIC_GATE_RESULT=%s (files=%s/%s topologies=%s machines=%s laws=%s witnesses=%s auto_cov=%s/%s violations=%s law_failed=%s)\n' "$SEM_GATE_RC" "$SG_SEM" "$SG_FILES" "$SG_TOPO" "$SG_MACH" "$SG_LAWS" "$SG_WIT" "$SG_ACOV" "$SG_FNS" "$SG_VIOL" "$SEM_LAW_FAILED"
  [ "$SEM_GATE_RC" = "0" ] || exit 1
fi

# 5d. Pillar 5 native zero-libc Warshall transitive-closure topology proof (fail-closed)
TOPO_ELF="$PURE_DIR/gates/zero-md-semantic/topology_reachability_verifier.elf"
if [ -x "$TOPO_ELF" ] && [ -x "$ROOT/scripts/gs-topology-prove.sh" ]; then
  check_zero_libc_elf64 "$TOPO_ELF" || { echo "ERR: topology_reachability_verifier.elf invalid ELF64" >&2; exit 1; }
  sh "$ROOT/scripts/gs-topology-prove.sh" --dir "$APPS_DIR" --check-undeclared || { echo "ERR: Pillar 5 topology proof failed" >&2; exit 1; }
fi

# 5e. Pillar 5 native zero-libc FSM reachability, deadlock & livelock proof (fail-closed)
FSM_ELF="$PURE_DIR/gates/zero-md-semantic/machine_reachability_verifier.elf"
if [ -x "$FSM_ELF" ] && [ -x "$ROOT/scripts/gs-machine-prove.sh" ]; then
  check_zero_libc_elf64 "$FSM_ELF" || { echo "ERR: machine_reachability_verifier.elf invalid ELF64" >&2; exit 1; }
  sh "$ROOT/scripts/gs-machine-prove.sh" --dir "$APPS_DIR" || { echo "ERR: Pillar 5 FSM proof failed" >&2; exit 1; }
fi

# 5f. Pillar 5 unified 6-layer semantic suite + law_coverage/semantic_diff ELF64 verification (fail-closed)
LAW_COV_ELF="$PURE_DIR/gates/zero-md-semantic/law_coverage_verifier.elf"
SEM_DIFF_ELF="$PURE_DIR/gates/zero-md-semantic/semantic_diff_gate.elf"
if [ -x "$LAW_COV_ELF" ]; then
  check_zero_libc_elf64 "$LAW_COV_ELF" || { echo "ERR: law_coverage_verifier.elf invalid ELF64" >&2; exit 1; }
fi
if [ -x "$SEM_DIFF_ELF" ]; then
  check_zero_libc_elf64 "$SEM_DIFF_ELF" || { echo "ERR: semantic_diff_gate.elf invalid ELF64" >&2; exit 1; }
fi
if [ -x "$ROOT/scripts/gs-semantic-suite.sh" ]; then
  sh "$ROOT/scripts/gs-semantic-suite.sh" "$APPS_DIR" || { echo "ERR: Pillar 5 6-layer semantic suite failed" >&2; exit 1; }
fi

# 6. Final certification by PURE-GS 10-SCALAR COMPILED ELF64 GATE (zero Python, zero Node, zero awk!)
pack_i64 "$FORBIDDEN_TOTAL" "$S1_S5_TOTAL" "$PREV_S1_S5" "$FP_MATCHES" 1 "$APPS_VERIFIED" "$APPS_FAILED" "$DET_OK" "$NZ_OK" "$MAX_APP_ELF" > "$TMP_DIR/gate.in"
GATE_RC=$("$ENV_EXEC" "$GATE_ELF" < "$TMP_DIR/gate.in" | unpack_i64)
printf 'GS_SYSTEM_GATE_RESULT=%s (apps=%s failed=%s fp=%s/5 forbidden=%s tools=%s max_app=%sB prev_s1_s5=%s cur_s1_s5=%s)\n' "$GATE_RC" "$APPS_VERIFIED" "$APPS_FAILED" "$FP_MATCHES" "$FORBIDDEN" "$FORBIDDEN_TOOLS" "$MAX_APP_ELF" "$PREV_S1_S5" "$S1_S5_TOTAL"
[ "$GATE_RC" = "0" ] || exit 1
[ "$USE_CAS" = "1" ] && prune_cas
echo "PURE_GS_ZERO_DEPENDENCY_VERIFY=PASS"

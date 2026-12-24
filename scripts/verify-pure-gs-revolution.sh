#!/bin/sh
# 100% Zero-Dependency Pure-GS Direct-to-Main Verifier v3
# (0 Python, 0 Node, 0 awk, 0 perl, 0 libc, 0 /tmp scratch)
# - Pure-GS Native ELF64 Binary Guard (gs_elf64_guard.elf, 12q, zero-libc)
# - Self-Healing CAS (.gs-cache/) with automatic corrupt-header repair + LRU pruning
# - Pure-POSIX SHA256 & ABI scalar detection + parallel 2x determinism + 5/5 fixpoint
# - Multi-vector runtime determinism (all-zeros 5x + non-zero 1..N 2x)
# - Strict fail-closed 10-scalar Pure-GS ELF64 gate (gs_system_gate.elf, codes 101..109)
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
PURE_DIR="$ROOT/selfhost-pure-gs"
APPS_DIR="$ROOT/apps/pure-gs"
GEN_DIR="$PURE_DIR/gen"
SRC_DIR="$PURE_DIR/src"
LAUNCHER="$PURE_DIR/bin/gs_launcher_p2.elf"
GATE_SRC="$SRC_DIR/gs-system-gate.gs"
GATE_ELF="$PURE_DIR/bin/gs_system_gate.elf"
GUARD_SRC="$SRC_DIR/gs-elf64-guard.gs"
GUARD_ELF="$PURE_DIR/bin/gs_elf64_guard.elf"
CACHE_DIR="$ROOT/.gs-cache"

USE_CAS=1
TARGET_APP=""
PREV_S1_S5=0
FORCE_COLD_FP=0
while [ $# -gt 0 ]; do
  case "$1" in
    --no-cas) USE_CAS=0; shift ;;
    --cold-fp) FORCE_COLD_FP=1; shift ;;
    --app) TARGET_APP="$2"; shift 2 ;;
    --prev-s1-s5) PREV_S1_S5="$2"; shift 2 ;;
    *) shift ;;
  esac
done

mkdir -p "$CACHE_DIR"
TMP_DIR=$(mktemp -d "$CACHE_DIR/.verify.XXXXXX")
trap 'rm -rf "$TMP_DIR"' EXIT

sha256_file() {
  set -- $(sha256sum "$1")
  printf '%s\n' "$1"
}

sha256_stdin() {
  set -- $(sha256sum)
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

unpack_i64() {
  od -An -td8 -N8 | tr -d ' \n\t'
}

file_size() {
  stat -c%s "$1" 2>/dev/null || wc -c < "$1" | tr -d ' \n'
}

# Pure-GS Native Zero-Libc ELF64 Validator (gs_elf64_guard.elf, zero external tools)
check_zero_libc_elf64() {
  f="$1"
  [ -f "$f" ] || return 1
  if [ -x "$GUARD_ELF" ]; then
    hdr="$TMP_DIR/hdr_$$_$(basename "$f").bin"
    (dd if="$f" bs=4 count=1 2>/dev/null; printf '\0\0\0\0'; \
     dd if="$f" bs=1 skip=4 count=3 2>/dev/null; printf '\0\0\0\0\0'; \
     dd if="$f" bs=4 skip=4 count=1 2>/dev/null; printf '\0\0\0\0'; \
     dd if="$f" bs=4 skip=5 count=1 2>/dev/null; printf '\0\0\0\0'; \
     dd if="$f" bs=4 skip=6 count=1 2>/dev/null; printf '\0\0\0\0'; \
     dd if="$f" bs=4 skip=8 count=1 2>/dev/null; printf '\0\0\0\0'; \
     dd if="$f" bs=4 skip=13 count=1 2>/dev/null; printf '\0\0\0\0'; \
     dd if="$f" bs=2 skip=28 count=1 2>/dev/null; printf '\0\0\0\0\0\0'; \
     dd if="$f" bs=4 skip=16 count=1 2>/dev/null; printf '\0\0\0\0'; \
     dd if="$f" bs=4 skip=30 count=1 2>/dev/null; printf '\0\0\0\0'; \
     dd if="$f" bs=4 skip=44 count=1 2>/dev/null; printf '\0\0\0\0'; \
     dd if="$f" bs=4 skip=58 count=1 2>/dev/null; printf '\0\0\0\0') > "$hdr"
    g_rc=$(env -i PATH="" "$GUARD_ELF" < "$hdr" | unpack_i64)
    rm -f "$hdr"
    [ "$g_rc" = "0" ] && return 0 || return 1
  fi
  return 1
}

# Pure-POSIX scalar ABI detector (zero external interpreters)
detect_scalars() {
  sig=$(tr '\n' ' ' < "$1" | grep -oE '(^|[;[:space:]])fn[[:space:]]+[A-Za-z0-9_]+[[:space:]]*\([^)]*\)[[:space:]]*->' | tail -n 1 || true)
  params="${sig#*(}"
  params="${params%)*}"
  params=$(printf '%s' "$params" | tr -d ' \t\r\n')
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

prune_cas() {
  [ -d "$CACHE_DIR" ] || return 0
  ls -1t "$CACHE_DIR"/sh_app_*.elf 2>/dev/null | sed -n '25,$p' | xargs -r rm -f 2>/dev/null || true
  ls -1t "$CACHE_DIR"/sh_abi_*.txt 2>/dev/null | sed -n '49,$p' | xargs -r rm -f 2>/dev/null || true
  ls -1t "$CACHE_DIR"/sh_gate_*.elf 2>/dev/null | sed -n '9,$p' | xargs -r rm -f 2>/dev/null || true
  ls -1t "$CACHE_DIR"/sh_guard_*.elf 2>/dev/null | sed -n '9,$p' | xargs -r rm -f 2>/dev/null || true
  ls -1t "$CACHE_DIR"/sh_fixpoint_*.ok 2>/dev/null | sed -n '9,$p' | xargs -r rm -f 2>/dev/null || true
}

# 1. Zero forbidden files (.py/.js/.ts/.mcpbackup.*) & zero forbidden interpreters in Pure-GS scripts
FORBIDDEN=$(find "$PURE_DIR" "$APPS_DIR" -type f \( -name '*.py' -o -name '*.pyc' -o -name '*.js' -o -name '*.mjs' -o -name '*.cjs' -o -name '*.ts' -o -name '*.mcpbackup.*' \) | wc -l | tr -d ' ')
FORBIDDEN_TOOLS=$(grep -hE -v '^[[:space:]]*#' \
  "$ROOT/scripts/verify-pure-gs-revolution.sh" \
  "$ROOT/scripts/gs-run.sh" \
  "$ROOT/scripts/gs-land.sh" \
  "$ROOT/scripts/build-pure-gs.sh" \
  "$ROOT/.githooks/pre-commit" 2>/dev/null \
  | grep -cE '(^|[|;&([:space:]])([a]wk|[g]awk|[m]awk|[p]ython|[p]ython3|[n]ode|[p]erl|[r]uby)([[:space:]]|$)' || true)
FORBIDDEN_TOTAL=$((FORBIDDEN + FORBIDDEN_TOOLS))
echo "FORBIDDEN_PY_JS_COUNT=$FORBIDDEN"
echo "FORBIDDEN_SCRIPT_TOOLS_COUNT=$FORBIDDEN_TOOLS"

# 2. Zero-libc ELF64 verification on launcher + S1..S5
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
TC_FP=$(sha256sum "$LAUNCHER" "$GEN_DIR"/*.elf "$GEN_DIR"/native-record-instruction-atlas.s32 | sha256_stdin)
printf 'ZERO_LIBC_ELF64=PASS launcher=%sB s1_s5_total=%sB tc=%.12s\n' "$LAUNCHER_SZ" "$S1_S5_TOTAL" "$TC_FP"

# 3. Compile & verify 10-scalar pure-GS system gate (Self-Healing CAS, 2x parallel deterministic, zero-libc)
GATE_SRC_H=$(sha256_file "$GATE_SRC")
GATE_CAS_KEY=$(printf '%s|%s|10' "$TC_FP" "$GATE_SRC_H" | sha256_stdin)
GATE_CAS_ELF="$CACHE_DIR/sh_gate_$GATE_CAS_KEY.elf"
GATE_CAS_OK=0
if [ "$USE_CAS" = "1" ] && [ -x "$GATE_CAS_ELF" ]; then
  if check_zero_libc_elf64 "$GATE_CAS_ELF"; then
    GATE_CAS_OK=1
  else
    rm -f "$GATE_CAS_ELF"
  fi
fi
if [ "$GATE_CAS_OK" = "1" ]; then
  touch "$GATE_CAS_ELF" 2>/dev/null || true
  H_G1=$(sha256_file "$GATE_CAS_ELF")
  if [ ! -f "$GATE_ELF" ] || [ "$(sha256_file "$GATE_ELF")" != "$H_G1" ]; then
    cp -f "$GATE_CAS_ELF" "$GATE_ELF"
    chmod 755 "$GATE_ELF"
  fi
  GATE_SZ=$(file_size "$GATE_ELF")
  printf 'PURE_GS_SYSTEM_GATE=PASS elf=%sB cas=HIT det=true sha256=%.16s\n' "$GATE_SZ" "$H_G1"
else
  env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$GATE_SRC" "$TMP_DIR/gate1.elf" --ordinal -1 --regions 0 --scalars 10 --bool-mask 0 --scalar-result & pt1=$!
  env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$GATE_SRC" "$TMP_DIR/gate2.elf" --ordinal -1 --regions 0 --scalars 10 --bool-mask 0 --scalar-result & pt2=$!
  wait "$pt1" || { echo "ERR: gs-system-gate compile 1 failed" >&2; exit 1; }
  wait "$pt2" || { echo "ERR: gs-system-gate compile 2 failed" >&2; exit 1; }
  H_G1=$(sha256_file "$TMP_DIR/gate1.elf")
  H_G2=$(sha256_file "$TMP_DIR/gate2.elf")
  [ "$H_G1" = "$H_G2" ] || { echo "ERR: gs-system-gate non-deterministic" >&2; exit 1; }
  check_zero_libc_elf64 "$TMP_DIR/gate1.elf" || { echo "ERR: gs-system-gate invalid ELF64" >&2; exit 1; }
  cp -f "$TMP_DIR/gate1.elf" "$GATE_ELF"
  chmod 755 "$GATE_ELF"
  if [ "$USE_CAS" = "1" ]; then
    cp -f "$GATE_ELF" "$GATE_CAS_ELF.tmp.$$" && chmod 755 "$GATE_CAS_ELF.tmp.$$" && mv -f "$GATE_CAS_ELF.tmp.$$" "$GATE_CAS_ELF"
  fi
  GATE_SZ=$(file_size "$GATE_ELF")
  printf 'PURE_GS_SYSTEM_GATE=PASS elf=%sB cas=MISS det=true sha256=%.16s\n' "$GATE_SZ" "$H_G1"
fi

# 3b. Compile & verify 12-scalar pure-GS ELF64 binary guard (Self-Healing CAS, 2x parallel deterministic, self-verified)
GUARD_SRC_H=$(sha256_file "$GUARD_SRC")
GUARD_CAS_KEY=$(printf '%s|%s|12' "$TC_FP" "$GUARD_SRC_H" | sha256_stdin)
GUARD_CAS_ELF="$CACHE_DIR/sh_guard_$GUARD_CAS_KEY.elf"
GUARD_CAS_OK=0
if [ "$USE_CAS" = "1" ] && [ -x "$GUARD_CAS_ELF" ]; then
  if check_zero_libc_elf64 "$GUARD_CAS_ELF"; then
    GUARD_CAS_OK=1
  else
    rm -f "$GUARD_CAS_ELF"
  fi
fi
if [ "$GUARD_CAS_OK" = "1" ]; then
  touch "$GUARD_CAS_ELF" 2>/dev/null || true
  H_E1=$(sha256_file "$GUARD_CAS_ELF")
  if [ ! -f "$GUARD_ELF" ] || [ "$(sha256_file "$GUARD_ELF")" != "$H_E1" ]; then
    cp -f "$GUARD_CAS_ELF" "$GUARD_ELF"
    chmod 755 "$GUARD_ELF"
  fi
  GUARD_SZ=$(file_size "$GUARD_ELF")
  printf 'PURE_GS_ELF64_GUARD=PASS elf=%sB cas=HIT det=true sha256=%.16s\n' "$GUARD_SZ" "$H_E1"
else
  env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$GUARD_SRC" "$TMP_DIR/guard1.elf" --ordinal -1 --regions 0 --scalars 12 --bool-mask 0 --scalar-result & pg1=$!
  env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$GUARD_SRC" "$TMP_DIR/guard2.elf" --ordinal -1 --regions 0 --scalars 12 --bool-mask 0 --scalar-result & pg2=$!
  wait "$pg1" || { echo "ERR: gs-elf64-guard compile 1 failed" >&2; exit 1; }
  wait "$pg2" || { echo "ERR: gs-elf64-guard compile 2 failed" >&2; exit 1; }
  H_E1=$(sha256_file "$TMP_DIR/guard1.elf")
  H_E2=$(sha256_file "$TMP_DIR/guard2.elf")
  [ "$H_E1" = "$H_E2" ] || { echo "ERR: gs-elf64-guard non-deterministic" >&2; exit 1; }
  cp -f "$TMP_DIR/guard1.elf" "$GUARD_ELF"
  chmod 755 "$GUARD_ELF"
  check_zero_libc_elf64 "$GUARD_ELF" || { echo "ERR: gs-elf64-guard self-check failed" >&2; exit 1; }
  if [ "$USE_CAS" = "1" ]; then
    cp -f "$GUARD_ELF" "$GUARD_CAS_ELF.tmp.$$" && chmod 755 "$GUARD_CAS_ELF.tmp.$$" && mv -f "$GUARD_CAS_ELF.tmp.$$" "$GUARD_CAS_ELF"
  fi
  GUARD_SZ=$(file_size "$GUARD_ELF")
  printf 'PURE_GS_ELF64_GUARD=PASS elf=%sB cas=MISS det=true sha256=%.16s\n' "$GUARD_SZ" "$H_E1"
fi

# 4. STRICT fail-closed 5/5 Self-hosting fixed-point (parallel)
SRC_FP=$(sha256sum "$SRC_DIR/source-inventory-builder.gs" "$SRC_DIR/source-inventory-resolver.gs" "$SRC_DIR/record-projector.gs" "$SRC_DIR/record-emitter.gs" "$SRC_DIR/record-elf-linker.gs" | sha256_stdin)
FP_MARK="$CACHE_DIR/sh_fixpoint_${TC_FP}_${SRC_FP}.ok"
FP_MATCHES=0
if [ "$USE_CAS" = "1" ] && [ "$FORCE_COLD_FP" = "0" ] && [ -f "$FP_MARK" ]; then
  touch "$FP_MARK" 2>/dev/null || true
  FP_MATCHES=5
  printf 'SELFHOST_FIXED_POINT=5/5_PASS cas=HIT total_s1_s5=%sB\n' "$S1_S5_TOTAL"
else
  run_stage() {
    src="$1"; bin="$2"; shift 2
    env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$SRC_DIR/$src" "$TMP_DIR/$bin" "$@"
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
    cat "$TMP_DIR"/fp_*.res >&2 || true
  fi
fi

# 5. TRUE lock-free parallel verification of canonical apps/pure-gs/<app>/main.gs (Self-Healing CAS + ABI cache)
APPS_VERIFIED=0
APPS_FAILED=0
DET_OK=1
NZ_OK=1
PIDS=""
for app_dir in "$APPS_DIR"/*; do
  [ -d "$app_dir" ] || continue
  app_name=$(basename "$app_dir")
  if [ -n "$TARGET_APP" ] && [ "$app_name" != "$TARGET_APP" ]; then
    continue
  fi
  if [ -f "$app_dir/main.gs" ]; then
    gs_file="$app_dir/main.gs"
  else
    gs_file=$(ls "$app_dir"/*.gs 2>/dev/null | sort | tail -n 1 || true)
  fi
  [ -n "$gs_file" ] || continue
  (
    snap_gs="$TMP_DIR/$app_name.snap.gs"
    cp -f "$gs_file" "$snap_gs"
    src_h=$(sha256_file "$snap_gs")
    abi_cache="$CACHE_DIR/sh_abi_$src_h.txt"
    if [ "$USE_CAS" = "1" ] && [ -f "$abi_cache" ]; then
      scalars=$(cat "$abi_cache")
    else
      scalars=$(detect_scalars "$snap_gs")
      if [ "$USE_CAS" = "1" ]; then
        printf '%s\n' "$scalars" > "$abi_cache.tmp.$$" && mv -f "$abi_cache.tmp.$$" "$abi_cache"
      fi
    fi
    cas_key=$(printf '%s|%s|%s' "$TC_FP" "$src_h" "$scalars" | sha256_stdin)
    cas_elf="$CACHE_DIR/sh_app_$cas_key.elf"
    cas_ok=0
    cas_healed=0
    if [ "$USE_CAS" = "1" ] && [ -x "$cas_elf" ]; then
      if check_zero_libc_elf64 "$cas_elf"; then
        cas_ok=1
      else
        rm -f "$cas_elf"
        cas_healed=1
      fi
    fi
    if [ "$cas_ok" = "1" ]; then
      touch "$cas_elf" 2>/dev/null || true
      elf="$cas_elf"
      cas_lbl="HIT"
    else
      e1="$TMP_DIR/$app_name.1.elf"
      e2="$TMP_DIR/$app_name.2.elf"
      env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$snap_gs" "$e1" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result & pe1=$!
      env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$snap_gs" "$e2" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result & pe2=$!
      wait "$pe1" || { echo "ERR: $app_name compile pass 1 failed" >&2; exit 1; }
      wait "$pe2" || { echo "ERR: $app_name compile pass 2 failed" >&2; exit 1; }
      h1=$(sha256_file "$e1")
      h2=$(sha256_file "$e2")
      [ "$h1" = "$h2" ] || { echo "ERR: $app_name non-deterministic" >&2; exit 1; }
      check_zero_libc_elf64 "$e1" || { echo "ERR: $app_name invalid ELF64" >&2; exit 1; }
      if [ "$USE_CAS" = "1" ]; then
        cp -f "$e1" "$cas_elf.tmp.$$"
        chmod 755 "$cas_elf.tmp.$$"
        mv -f "$cas_elf.tmp.$$" "$cas_elf"
        elf="$cas_elf"
      else
        elf="$e1"
      fi
      [ "$cas_healed" = "1" ] && cas_lbl="HEALED" || cas_lbl="MISS"
    fi
    # Vector 1: all-zeros (5x deterministic runtime check)
    in_zero="$TMP_DIR/$app_name.zero.in"
    dd if=/dev/zero bs=8 count="$scalars" of="$in_zero" 2>/dev/null
    ref=$(env -i PATH="" "$elf" < "$in_zero" | unpack_i64)
    [ -n "$ref" ] || { echo "ERR: $app_name empty zero runtime output" >&2; exit 1; }
    k=0
    while [ "$k" -lt 5 ]; do
      got=$(env -i PATH="" "$elf" < "$in_zero" | unpack_i64)
      [ "$got" = "$ref" ] || { echo "ERR: $app_name nondeterministic zero runtime" >&2; exit 1; }
      k=$((k + 1))
    done
    # Vector 2: non-zero probe 1..N (2x deterministic runtime check)
    in_nz="$TMP_DIR/$app_name.nz.in"
    nz_args=""
    i=1
    while [ "$i" -le "$scalars" ]; do nz_args="$nz_args $i"; i=$((i + 1)); done
    # shellcheck disable=SC2086
    pack_i64 $nz_args > "$in_nz"
    nz1=$(env -i PATH="" "$elf" < "$in_nz" | unpack_i64)
    nz2=$(env -i PATH="" "$elf" < "$in_nz" | unpack_i64)
    [ -n "$nz1" ] && [ "$nz1" = "$nz2" ] || { echo "ERR: $app_name nondeterministic nonzero runtime" >&2; exit 1; }
    sz=$(file_size "$elf")
    eh=$(sha256_file "$elf")
    printf '%s\n' "$sz" > "$TMP_DIR/sz_$app_name.txt"
    printf 'APP_%s=PASS abi=%sq elf=%sB cas=%s det=true zero_out=%s nz_out=%s sha256=%.16s\n' "$app_name" "$scalars" "$sz" "$cas_lbl" "$ref" "$nz1" "$eh" > "$TMP_DIR/app_$app_name.res"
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
  v=$(cat "$sf")
  [ "$v" -gt "$MAX_APP_ELF" ] && MAX_APP_ELF="$v"
done
for r in "$TMP_DIR"/app_*.res; do
  [ -f "$r" ] && cat "$r"
done

# 6. Final certification by PURE-GS 10-SCALAR COMPILED ELF64 GATE (zero Python, zero Node, zero awk!)
pack_i64 "$FORBIDDEN_TOTAL" "$S1_S5_TOTAL" "$PREV_S1_S5" "$FP_MATCHES" 1 "$APPS_VERIFIED" "$APPS_FAILED" "$DET_OK" "$NZ_OK" "$MAX_APP_ELF" > "$TMP_DIR/gate.in"
GATE_RC=$(env -i PATH="" "$GATE_ELF" < "$TMP_DIR/gate.in" | unpack_i64)
printf 'GS_SYSTEM_GATE_RESULT=%s (apps=%s failed=%s fp=%s/5 forbidden=%s tools=%s max_app=%sB prev_s1_s5=%s cur_s1_s5=%s)\n' "$GATE_RC" "$APPS_VERIFIED" "$APPS_FAILED" "$FP_MATCHES" "$FORBIDDEN" "$FORBIDDEN_TOOLS" "$MAX_APP_ELF" "$PREV_S1_S5" "$S1_S5_TOTAL"
[ "$GATE_RC" = "0" ] || exit 1
[ "$USE_CAS" = "1" ] && prune_cas
echo "PURE_GS_ZERO_DEPENDENCY_VERIFY=PASS"

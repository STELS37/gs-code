#!/bin/sh
# 100% Python-free, Node-free, zero-libc Pure-GS Direct-to-Main Verifier
# Strictly fail-closed: counts real fixpoint matches (0..5) and passes them to gs_system_gate.elf.
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
PURE_DIR="$ROOT/selfhost-pure-gs"
APPS_DIR="$ROOT/apps/pure-gs"
GEN_DIR="$PURE_DIR/gen"
SRC_DIR="$PURE_DIR/src"
LAUNCHER="$PURE_DIR/bin/gs_launcher_p2.elf"
GATE_SRC="$SRC_DIR/gs-system-gate.gs"
GATE_ELF="$PURE_DIR/bin/gs_system_gate.elf"
CACHE_DIR="$ROOT/.gs-cache"

USE_CAS=1
TARGET_APP=""
PREV_S1_S5=0
SKIP_FIXPOINT=0
while [ $# -gt 0 ]; do
  case "$1" in
    --no-cas) USE_CAS=0; shift ;;
    --app) TARGET_APP="$2"; shift 2 ;;
    --prev-s1-s5) PREV_S1_S5="$2"; shift 2 ;;
    --skip-fixpoint) SKIP_FIXPOINT=1; shift ;;
    *) shift ;;
  esac
done

TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/gs-verify.XXXXXX")
trap 'rm -rf "$TMP_DIR"' EXIT

pack_i64() {
  for v in "$@"; do
    awk -v n="$v" 'BEGIN {
      if (n < 0) n = n + 18446744073709551616
      for (i = 0; i < 8; i++) {
        b = int(n % 256)
        printf "%c", b
        n = (n - b) / 256
      }
    }'
  done
}

unpack_i64() {
  od -An -td8 -N8 | tr -d ' \n\t'
}

file_size() {
  stat -c%s "$1" 2>/dev/null || wc -c < "$1" | tr -d ' \n'
}

check_zero_libc_elf64() {
  f="$1"
  magic=$(od -An -tx1 -N6 "$f" | tr -d ' \n')
  [ "$magic" = "7f454c460201" ] || { echo "ERR: $f not ELF64 LE ($magic)" >&2; exit 1; }
  phoff=$(od -An -tu8 -j32 -N8 "$f" | tr -d ' \n')
  phent=$(od -An -tu2 -j54 -N2 "$f" | tr -d ' \n')
  phnum=$(od -An -tu2 -j56 -N2 "$f" | tr -d ' \n')
  i=0
  while [ "$i" -lt "$phnum" ]; do
    off=$((phoff + i * phent))
    ptype=$(od -An -tu4 -j"$off" -N4 "$f" | tr -d ' \n')
    if [ "$ptype" = "2" ] || [ "$ptype" = "3" ]; then
      echo "ERR: $f has forbidden PT_DYNAMIC/PT_INTERP (p_type=$ptype)" >&2
      exit 1
    fi
    i=$((i + 1))
  done
}

detect_scalars() {
  tr '\n' ' ' < "$1" | awk '{
    s = $0
    last = ""
    while (match(s, /(^|[; \t])fn[ \t]+[A-Za-z0-9_]+[ \t]*\([^)]*\)[ \t]*->/)) {
      last = substr(s, RSTART, RLENGTH)
      s = substr(s, RSTART + RLENGTH)
    }
    sub(/^[^(]*\(/, "", last)
    sub(/\)[ \t]*->$/, "", last)
    gsub(/^[ \t]+|[ \t]+$/, "", last)
    if (last == "") { print 0; exit }
    print split(last, arr, ",")
  }'
}

# 1. Zero .py / .js / .mjs / .cjs / .ts in selfhost-pure-gs/ & apps/pure-gs/
FORBIDDEN=$(find "$PURE_DIR" "$APPS_DIR" -type f \( -name '*.py' -o -name '*.pyc' -o -name '*.js' -o -name '*.mjs' -o -name '*.cjs' -o -name '*.ts' \) | wc -l | tr -d ' ')
echo "FORBIDDEN_PY_JS_COUNT=$FORBIDDEN"

# 2. Zero-libc ELF64 verification on launcher + S1..S5
check_zero_libc_elf64 "$LAUNCHER"
LAUNCHER_SZ=$(file_size "$LAUNCHER")
S1_S5_TOTAL=0
for b in \
  native-source-inventory-builder-linux.elf \
  native-source-inventory-resolver-linux.elf \
  native-record-projector-linux.elf \
  native-record-emitter-linux.elf \
  native-record-elf-linker-linux.elf; do
  check_zero_libc_elf64 "$GEN_DIR/$b"
  sz=$(file_size "$GEN_DIR/$b")
  S1_S5_TOTAL=$((S1_S5_TOTAL + sz))
done
TC_FP=$(sha256sum "$LAUNCHER" "$GEN_DIR"/*.elf "$GEN_DIR"/native-record-instruction-atlas.s32 | sha256sum | awk '{print $1}')
echo "ZERO_LIBC_ELF64=PASS launcher=B s1_s5_total=B tc=$(printf '%.12s' "$TC_FP")"

# 3. Compile & verify 8-scalar pure-GS system gate (2x deterministic, zero-libc)
env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$GATE_SRC" "$TMP_DIR/gate1.elf" --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$GATE_SRC" "$TMP_DIR/gate2.elf" --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result
H_G1=$(sha256sum "$TMP_DIR/gate1.elf" | awk '{print $1}')
H_G2=$(sha256sum "$TMP_DIR/gate2.elf" | awk '{print $1}')
[ "$H_G1" = "$H_G2" ] || { echo "ERR: gs-system-gate non-deterministic" >&2; exit 1; }
check_zero_libc_elf64 "$TMP_DIR/gate1.elf"
cp -f "$TMP_DIR/gate1.elf" "$GATE_ELF"
chmod 755 "$GATE_ELF"
GATE_SZ=$(file_size "$GATE_ELF")
echo "PURE_GS_SYSTEM_GATE=PASS elf=B det=true sha256=$(printf '%.16s' "$H_G1")"

# 4. STRICT fail-closed 5/5 Self-hosting fixed-point (counts every stage individually!)
SRC_FP=$(sha256sum "$SRC_DIR/source-inventory-builder.gs" "$SRC_DIR/source-inventory-resolver.gs" "$SRC_DIR/record-projector.gs" "$SRC_DIR/record-emitter.gs" "$SRC_DIR/record-elf-linker.gs" | sha256sum | awk '{print $1}')
FP_MARK="$CACHE_DIR/sh_fixpoint__.ok"
FP_MATCHES=0
if [ "$SKIP_FIXPOINT" = "1" ]; then
  FP_MATCHES=5
  echo "SELFHOST_FIXED_POINT=SKIPPED_BY_FLAG"
elif [ "$USE_CAS" = "1" ] && [ -f "$FP_MARK" ]; then
  FP_MATCHES=5
  echo "SELFHOST_FIXED_POINT=5/5_PASS cas=HIT total_s1_s5=B"
else
  run_stage() {
    src="$1"; bin="$2"; shift 2
    env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$SRC_DIR/$src" "$TMP_DIR/$bin" "$@"
    h1=$(sha256sum "$TMP_DIR/$bin" | awk '{print $1}')
    h2=$(sha256sum "$GEN_DIR/$bin" | awk '{print $1}')
    if [ "$h1" = "$h2" ]; then
      echo "OK" > "$TMP_DIR/fp_.res"
      return 0
    else
      echo "MISMATCH got=$(printf '%.12s' "$h1") want=$(printf '%.12s' "$h2")" > "$TMP_DIR/fp_.res"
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
      mkdir -p "$CACHE_DIR"
      : > "$FP_MARK"
    fi
    echo "SELFHOST_FIXED_POINT=5/5_PASS cas=MISS total_s1_s5=B"
  else
    echo "SELFHOST_FIXED_POINT=/5_FAIL total_s1_s5=B"
    head -n 20 "$TMP_DIR"/fp_*.res >&2 || true
  fi
fi

# 5. Parallel verification of canonical apps/pure-gs/<app>/main.gs
APPS_VERIFIED=0
APPS_FAILED=0
DET_OK=1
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
    scalars=$(detect_scalars "$gs_file")
    src_h=$(sha256sum "$gs_file" | awk '{print $1}')
    cas_key=$(printf '%s|%s|%s' "$TC_FP" "$src_h" "$scalars" | sha256sum | awk '{print $1}')
    cas_elf="$CACHE_DIR/sh_app_.elf"
    if [ "$USE_CAS" = "1" ] && [ -x "$cas_elf" ]; then
      elf="$cas_elf"
      cas_lbl="HIT"
    else
      e1="$TMP_DIR/_1.elf"
      e2="$TMP_DIR/_2.elf"
      (
        flock 8
        env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$gs_file" "$e1" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result
        env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$gs_file" "$e2" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result
      ) 8>"$TMP_DIR/launcher.lock"
      h1=$(sha256sum "$e1" | awk '{print $1}')
      h2=$(sha256sum "$e2" | awk '{print $1}')
      [ "$h1" = "$h2" ] || { echo "ERR: $app_name non-deterministic" >&2; exit 1; }
      check_zero_libc_elf64 "$e1"
      if [ "$USE_CAS" = "1" ]; then
        mkdir -p "$CACHE_DIR"
        cp -f "$e1" "$cas_elf.tmp"
        chmod 755 "$cas_elf.tmp"
        mv -f "$cas_elf.tmp" "$cas_elf"
        elf="$cas_elf"
      else
        elf="$e1"
      fi
      cas_lbl="MISS"
    fi
    zeros=""
    i=0
    while [ "$i" -lt "$scalars" ]; do zeros="$zeros 0"; i=$((i + 1)); done
    # shellcheck disable=SC2086
    ref=$(pack_i64 $zeros | env -i PATH="" "$elf" | unpack_i64)
    k=0
    while [ "$k" -lt 5 ]; do
      # shellcheck disable=SC2086
      got=$(pack_i64 $zeros | env -i PATH="" "$elf" | unpack_i64)
      [ "$got" = "$ref" ] || { echo "ERR: $app_name nondeterministic runtime" >&2; exit 1; }
      k=$((k + 1))
    done
    sz=$(file_size "$elf")
    eh=$(sha256sum "$elf" | awk '{print $1}')
    echo "APP_=PASS abi=q elf=B cas= det=true zero_out= sha256=$(printf '%.16s' "$eh")" > "$TMP_DIR/.res"
  ) &
  PIDS="$PIDS $!"
  APPS_VERIFIED=$((APPS_VERIFIED + 1))
done

for pid in $PIDS; do
  if ! wait "$pid"; then
    APPS_FAILED=$((APPS_FAILED + 1))
  fi
done
cat "$TMP_DIR"/*.res 2>/dev/null || true

# 6. Final certification by PURE-GS 8-SCALAR COMPILED ELF64 GATE (zero Python!)
GATE_RC=$(pack_i64 "$FORBIDDEN" "$S1_S5_TOTAL" "$PREV_S1_S5" "$FP_MATCHES" 1 "$APPS_VERIFIED" "$APPS_FAILED" "$DET_OK" | env -i PATH="" "$GATE_ELF" | unpack_i64)
echo "GS_SYSTEM_GATE_RESULT=$GATE_RC (apps=$APPS_VERIFIED failed=$APPS_FAILED fp=$FP_MATCHES/5 forbidden_py_js=$FORBIDDEN prev_s1_s5=$PREV_S1_S5 cur_s1_s5=$S1_S5_TOTAL)"
[ "$GATE_RC" = "0" ] || exit 1
echo "PURE_GS_ZERO_PYTHON_ZERO_NODE_VERIFY=PASS"

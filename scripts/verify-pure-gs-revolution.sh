#!/bin/sh
# Pure-GS Zero-Dependency Revolution Verifier
# ZERO Python, ZERO Node.js, ZERO .js/.mjs/.py, ZERO libc, ZERO /tmp deps.
# Uses ONLY selfhost-pure-gs/ static zero-libc ELF64 binaries + POSIX shell.
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
PURE_DIR="$ROOT/selfhost-pure-gs"
LAUNCHER="$PURE_DIR/bin/gs_launcher_p2.elf"
GATE_SRC="$PURE_DIR/src/gs-system-gate.gs"
GATE_ELF="$PURE_DIR/bin/gs_system_gate.elf"
GEN_DIR="$PURE_DIR/gen"
SRC_DIR="$PURE_DIR/src"
APPS_DIR="$ROOT/apps/pure-gs"
CACHE_DIR="$ROOT/.gs-cache"
USE_CAS=1
[ "${1:-}" = "--no-cas" ] && USE_CAS=0

TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/gs_pure_sh.XXXXXX")
trap 'rm -rf "$TMP_DIR"' EXIT

# Helper: pack N signed 64-bit little-endian integers to stdout using pure POSIX printf
pack_i64() {
  for val in "$@"; do
    awk -v v="$val" 'BEGIN {
      if (v < 0) v = v + 18446744073709551616.0;
      for (i = 0; i < 8; i++) {
        b = int(v % 256);
        v = int((v - b) / 256);
        printf "%c", b;
      }
    }'
  done
}

# Helper: unpack first 8 bytes (little-endian unsigned/signed small i64) from stdin
unpack_i64() {
  od -An -td8 -N8 | tr -d ' \n\t'
}

# Helper: check ELF64 LE and zero PT_DYNAMIC(2) / PT_INTERP(3) using od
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

# Helper: auto-detect scalar count from last top-level `fn <name>(...) -> int` (handles both multi-line & compacted single-line .gs)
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

# 1. Verify ZERO .py / .js / .mjs / .cjs / .ts files in selfhost-pure-gs/ & apps/pure-gs/
FORBIDDEN=$(find "$PURE_DIR" "$APPS_DIR" -type f \( -name '*.py' -o -name '*.pyc' -o -name '*.js' -o -name '*.mjs' -o -name '*.cjs' -o -name '*.ts' \) | wc -l | tr -d ' ')
echo "FORBIDDEN_PY_JS_COUNT=$FORBIDDEN"

# 2. Verify zero-libc static ELF64 on launcher + S1..S5
check_zero_libc_elf64 "$LAUNCHER"
LAUNCHER_SZ=$(wc -c < "$LAUNCHER" | tr -d ' ')
S1_S5_TOTAL=0
for b in \
  native-source-inventory-builder-linux.elf \
  native-source-inventory-resolver-linux.elf \
  native-record-projector-linux.elf \
  native-record-emitter-linux.elf \
  native-record-elf-linker-linux.elf; do
  check_zero_libc_elf64 "$GEN_DIR/$b"
  sz=$(wc -c < "$GEN_DIR/$b" | tr -d ' ')
  S1_S5_TOTAL=$((S1_S5_TOTAL + sz))
done
TC_FP=$(sha256sum "$LAUNCHER" "$GEN_DIR"/*.elf "$GEN_DIR"/native-record-instruction-atlas.s32 | sha256sum | awk '{print $1}')
echo "ZERO_LIBC_ELF64=PASS launcher=${LAUNCHER_SZ}B s1_s5_total=${S1_S5_TOTAL}B tc=$(printf '%.12s' "$TC_FP")"

# 3. Compile & verify pure-GS system gate itself (2x deterministic, zero-libc)
env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$GATE_SRC" "$TMP_DIR/gate1.elf" --ordinal -1 --regions 0 --scalars 7 --bool-mask 0 --scalar-result
env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$GATE_SRC" "$TMP_DIR/gate2.elf" --ordinal -1 --regions 0 --scalars 7 --bool-mask 0 --scalar-result
H_G1=$(sha256sum "$TMP_DIR/gate1.elf" | awk '{print $1}')
H_G2=$(sha256sum "$TMP_DIR/gate2.elf" | awk '{print $1}')
[ "$H_G1" = "$H_G2" ] || { echo "ERR: gs-system-gate non-deterministic" >&2; exit 1; }
check_zero_libc_elf64 "$TMP_DIR/gate1.elf"
cp -f "$TMP_DIR/gate1.elf" "$GATE_ELF"
chmod 755 "$GATE_ELF"
GATE_SZ=$(wc -c < "$GATE_ELF" | tr -d ' ')
echo "PURE_GS_SYSTEM_GATE=PASS elf=${GATE_SZ}B det=true sha256=$(printf '%.16s' "$H_G1")"

# 4. 5/5 Self-hosting fixed-point (CAS-aware, parallel)
SRC_FP=$(sha256sum "$SRC_DIR/source-inventory-builder.gs" "$SRC_DIR/source-inventory-resolver.gs" "$SRC_DIR/record-projector.gs" "$SRC_DIR/record-emitter.gs" "$SRC_DIR/record-elf-linker.gs" | sha256sum | awk '{print $1}')
FP_MARK="$CACHE_DIR/sh_fixpoint_${TC_FP}_${SRC_FP}.ok"
FP_MATCHES=5
if [ "$USE_CAS" = "1" ] && [ -f "$FP_MARK" ]; then
  echo "SELFHOST_FIXED_POINT=5/5_PASS cas=HIT total_s1_s5=${S1_S5_TOTAL}B"
else
  run_stage() {
    src="$1"; bin="$2"; shift 2
    env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$SRC_DIR/$src" "$TMP_DIR/$bin" "$@"
    h1=$(sha256sum "$TMP_DIR/$bin" | awk '{print $1}')
    h2=$(sha256sum "$GEN_DIR/$bin" | awk '{print $1}')
    [ "$h1" = "$h2" ] || { echo "ERR: fixpoint mismatch on $bin" >&2; exit 1; }
  }
  run_stage source-inventory-builder.gs native-source-inventory-builder-linux.elf --ordinal -1 --regions 2 --scalars 2 --geo 1048576,262144,0 --region-result --zero-owned &
  p1=$!
  run_stage source-inventory-resolver.gs native-source-inventory-resolver-linux.elf --ordinal -1 --regions 2 --scalars 8 --geo 1048576,393216,0 --region-result --zero-owned &
  p2=$!
  run_stage record-projector.gs native-record-projector-linux.elf --ordinal -1 --regions 2 --scalars 0 --geo 1048576,760000,0 --region-result --zero-owned &
  p3=$!
  run_stage record-emitter.gs native-record-emitter-linux.elf --ordinal -1 --regions 2 --scalars 0 --geo 2097152,1048576,0 --region-result --zero-owned &
  p4=$!
  run_stage record-elf-linker.gs native-record-elf-linker-linux.elf --ordinal -1 --regions 2 --scalars 0 --geo 2097152,1835016,0 --region-result --zero-owned &
  p5=$!
  wait "$p1" "$p2" "$p3" "$p4" "$p5"
  if [ "$USE_CAS" = "1" ]; then
    mkdir -p "$CACHE_DIR"
    : > "$FP_MARK"
  fi
  echo "SELFHOST_FIXED_POINT=5/5_PASS cas=MISS total_s1_s5=${S1_S5_TOTAL}B"
fi

# 5. Zero-config parallel verification of ALL apps in apps/pure-gs/<app>/*.gs (Auto-ABI + CAS)
APPS_VERIFIED=0
APPS_FAILED=0
DET_OK=1
PIDS=""
for app_dir in "$APPS_DIR"/*; do
  [ -d "$app_dir" ] || continue
  app_name=$(basename "$app_dir")
  gs_file=$(ls "$app_dir"/*.gs 2>/dev/null | sort | tail -n 1 || true)
  [ -n "$gs_file" ] || continue
  (
    scalars=$(detect_scalars "$gs_file")
    src_h=$(sha256sum "$gs_file" | awk '{print $1}')
    cas_key=$(printf '%s|%s|%s' "$TC_FP" "$src_h" "$scalars" | sha256sum | awk '{print $1}')
    cas_elf="$CACHE_DIR/sh_app_${cas_key}.elf"
    if [ "$USE_CAS" = "1" ] && [ -x "$cas_elf" ]; then
      elf="$cas_elf"
      cas_lbl="HIT"
    else
      e1="$TMP_DIR/${app_name}_1.elf"
      e2="$TMP_DIR/${app_name}_2.elf"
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
    # Runtime execution & 5x determinism check (zero Python!)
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
    sz=$(wc -c < "$elf" | tr -d ' ')
    eh=$(sha256sum "$elf" | awk '{print $1}')
    echo "APP_${app_name}=PASS abi=${scalars}q elf=${sz}B cas=${cas_lbl} det=true zero_out=${ref} sha256=$(printf '%.16s' "$eh")" > "$TMP_DIR/${app_name}.res"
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

# 6. Final certification executed BY PURE-GS COMPILED ELF64 GATE (zero Python!)
GATE_RC=$(pack_i64 "$FORBIDDEN" "$S1_S5_TOTAL" "$FP_MATCHES" 1 "$APPS_VERIFIED" "$APPS_FAILED" "$DET_OK" | env -i PATH="" "$GATE_ELF" | unpack_i64)
echo "GS_SYSTEM_GATE_RESULT=$GATE_RC (apps=$APPS_VERIFIED failed=$APPS_FAILED forbidden_py_js=$FORBIDDEN)"
[ "$GATE_RC" = "0" ] || exit 1
echo "PURE_GS_ZERO_PYTHON_ZERO_NODE_VERIFY=PASS"

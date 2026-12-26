#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../.." && pwd)"
C="$ROOT/scripts/gs-selfhost-compile.sh"
WORK="$(mktemp -d /tmp/p5-replay-gate.XXXXXX)"
trap 'rm -rf "$WORK"' EXIT

# 1. Double-compile deterministic zero-libc ELF64
"$C" "$DIR/p5_deterministic_replay.gs" "$WORK/r1.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/p5_deterministic_replay.gs" "$WORK/r2.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$WORK/r1.elf" "$WORK/r2.elf"
cmp -s "$WORK/r1.elf" "$DIR/p5_deterministic_replay.elf"
ELF="$DIR/p5_deterministic_replay.elf"
H="$(sha256sum "$ELF" | awk '{print $1}')"
SZ="$(stat -c%s "$ELF")"
INTERP="$(readelf -l "$ELF" | grep -c 'INTERP' || true)"
DYN="$(readelf -S "$ELF" | grep -cE 'DYNAMIC|DYNSYM' || true)"
NEEDED="$(readelf -d "$ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
OPS_ORACLE="$ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ]
python3 -c 'import struct,subprocess,sys; i,d,n=map(int,sys.argv[2:5]); inp=struct.pack("<q",64)+struct.pack("<64i",5,i,d,n,*([0]*60)); p=subprocess.run([sys.argv[1]],input=inp,capture_output=True,env={"PATH":""},check=True); rc,v=struct.unpack("<2i",p.stdout[:8]); sys.exit(0 if (rc==0 and v==1) else 1)' "$OPS_ORACLE" "$INTERP" "$DYN" "$NEEDED"
echo "BIN=p5_deterministic_replay DET=true sha256=${H:0:16} size=$SZ INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED"

GOLDEN="$DIR/fixtures/golden_trace.tsv"
MUTATED="$DIR/fixtures/mutated_trace.tsv"
TRUNC="$DIR/fixtures/truncated_trace.tsv"

# 2. Positive exact replay match under env -i PATH=""
POS_OUT="$(env -i PATH="" "$ELF" "$GOLDEN" "$GOLDEN" < /dev/null)"
echo "$POS_OUT" | grep -q '^P5_REPLAY=PASS$'
echo "$POS_OUT" | grep -q '^ACTION=COMMIT$'
echo "MATCH_CHECK=PASS"

# 3. Transactional patch rollback simulation on mutated trace
TARGET="$WORK/target.gs"
printf 'fn state_ok(x: int) -> int = 1;\n' > "$TARGET"
PRE_SHA="$(sha256sum "$TARGET" | awk '{print $1}')"
STAGE="$WORK/target.stage.gs"
printf 'fn state_ok(x: int) -> int = 999;\n' > "$STAGE"
set +e
DIV_OUT="$(env -i PATH="" "$ELF" "$GOLDEN" "$MUTATED" < /dev/null)"
RC_DIV=$?
set -e
if [ "$RC_DIV" -eq 0 ]; then
  mv "$STAGE" "$TARGET"
else
  rm -f "$STAGE"
fi
POST_SHA="$(sha256sum "$TARGET" | awk '{print $1}')"
[ "$RC_DIV" -eq 13 ]
[ "$PRE_SHA" = "$POST_SHA" ]
echo "$DIV_OUT" | grep -q '^P5_REPLAY=FAIL$'
echo "$DIV_OUT" | grep -q '^ACTION=ROLLBACK$'
echo "$DIV_OUT" | grep -q '^FIRST_DIVERGENCE_LINE=4$'
echo "DIVERGE_ROLLBACK_CHECK=PASS rc=$RC_DIV line=4 rollback_verified=true"

# 4. Truncated trace detection
set +e
TR_OUT="$(env -i PATH="" "$ELF" "$GOLDEN" "$TRUNC" < /dev/null)"
RC_TR=$?
set -e
[ "$RC_TR" -eq 13 ]
echo "$TR_OUT" | grep -q '^P5_REPLAY=FAIL$'
echo "$TR_OUT" | grep -q '^ACTION=ROLLBACK$'
echo "TRUNC_CHECK=PASS rc=$RC_TR"

# 5. Negative fail-closed gates: no args (22), missing file (2), symlink (40)
ln -sf "$GOLDEN" "$WORK/golden_link.tsv"
set +e
env -i PATH="" "$ELF" < /dev/null >/dev/null
RC_NOARG=$?
env -i PATH="" "$ELF" "$GOLDEN" "$WORK/missing.tsv" < /dev/null >/dev/null
RC_MISS=$?
env -i PATH="" "$ELF" "$GOLDEN" "$WORK/golden_link.tsv" < /dev/null >/dev/null
RC_SYM=$?
set -e
python3 -c 'import struct,subprocess,sys; na,ms,sy,dv,tr=map(int,sys.argv[2:7]); inp=struct.pack("<q",64)+struct.pack("<64i",4,na,ms,sy,dv,tr,*([0]*58)); p=subprocess.run([sys.argv[1]],input=inp,capture_output=True,env={"PATH":""},check=True); rc,v=struct.unpack("<2i",p.stdout[:8]); sys.exit(0 if (rc==0 and v==5) else 1)' "$OPS_ORACLE" "$RC_NOARG" "$RC_MISS" "$RC_SYM" "$RC_DIV" "$RC_TR"
echo "NEG_GATES=PASS noarg=rc$RC_NOARG miss=rc$RC_MISS sym_eloop=rc$RC_SYM"

# 6. SHA256SUMS verification
(cd "$DIR" && sha256sum -c SHA256SUMS)
echo "SHA256SUMS_CHECK=PASS"

echo "P5_DETERMINISTIC_REPLAY_GATE=PASS det=true zero_libc=true match=rc0 diverge=rc$RC_DIV trunc=rc$RC_TR rollback_verified=true neg_gates=3/3 env=empty"

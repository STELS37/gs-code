#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
T="$(mktemp -d /tmp/abiv2-live-XXXXXX)"
trap "rm -rf $T" EXIT
echo "hi" > "$T/f"
SRC_CLI="$ROOT/selfhost-pure-gs/gates/effect-seccomp/native_cli_e2e.gs"
C="$ROOT/scripts/gs-selfhost-compile.sh"

# 1. --cli (bit 8 = 0x100)
"$C" "$SRC_CLI" "$T/cli.elf" --cli --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/cli.elf" "$T/f" < /dev/null)" = "/t" ]

# 2. --cli --sys-crypto (bit 11 = 0x800, pure effect=0, +0B)
"$C" "$SRC_CLI" "$T/cry.elf" --cli --sys-crypto --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/cry.elf" "$T/f" < /dev/null)" = "/t" ]

# 3. --cli --sys-fs-dir (bit 10 = 0x400, getdents64 nr=217, +16B)
"$C" "$SRC_CLI" "$T/dir.elf" --cli --sys-fs-dir --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/dir.elf" "$T/f" < /dev/null)" = "/t" ]

# 4. Composite 0xF00 (--cli --wide-rpc --sys-fs-dir --sys-crypto)
"$C" "$SRC_CLI" "$T/all.elf" --cli --wide-rpc --sys-fs-dir --sys-crypto --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/all.elf" "$T/f" < /dev/null)" = "/t" ]
SZ_CLI=$(stat -c%s "$T/cli.elf")
[ "$(stat -c%s "$T/cry.elf")" -eq "$SZ_CLI" ]
[ "$(stat -c%s "$T/dir.elf")" -eq "$((SZ_CLI + 16))" ]
[ "$(stat -c%s "$T/all.elf")" -eq "$((SZ_CLI + 16))" ]

# 5. Fail-closed -205 / rc=51 when --sys-fs-dir lacks effect(fs_ro|fs_rw)
set +e
"$C" "$DIR/scalar8_abi_reg.gs" "$T/bad.elf" --cli --sys-fs-dir --regions 0 --scalars 8 --scalar-result 2>"$T/bad.err"
RC_BAD=$?
set -e
[ "$RC_BAD" -eq 51 ]

# 6. 8-scalar Frame-ABI regression ([1,2,3,4] + a1..a7 propagation)
"$C" "$DIR/scalar8_abi_reg.gs" "$T/s8.elf" --regions 0 --scalars 8 --scalar-result
python3 - "$T/s8.elf" << 'EOF'
import struct, subprocess, sys
p = sys.argv[1]
def call(*a):
    return struct.unpack("<q", subprocess.run([p], input=struct.pack("<8q", *a), capture_output=True, env={}).stdout)[0]
assert [call(0, i, 0, 0, 0, 0, 0, 0) for i in range(4)] == [1, 2, 3, 4]
assert call(1, 10, 20, 30, 40, 0, 0, 0) == 100
assert call(2, 0, 0, 0, 0, 5, 6, 7) == 18
EOF

# 7. Pure-GS W1/W2 helper (--sys-crypto, +0B)
"$C" "$DIR/abi_v2_helpers.gs" "$T/hlp.elf" --sys-crypto --regions 0 --scalars 8 --scalar-result
python3 - "$T/hlp.elf" << 'EOF'
import struct, subprocess, sys
p = sys.argv[1]
def call(*a):
    return struct.unpack("<q", subprocess.run([p], input=struct.pack("<8q", *a), capture_output=True, env={}).stdout)[0]
assert call(0, 10, 0, 0, 0, 0, 0, 0) == ord("a")
assert call(1, 71, 83, 0, 0, 0, 0, 0) == 1
assert call(1, 88, 88, 0, 0, 0, 0, 0) == 0
EOF

# 8. W1 real argv -> stdout (fd=1) text SYS_write under env -i PATH=""
"$C" "$DIR/w1_cli_stdout.gs" "$T/w1_out.elf" --cli --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/w1_out.elf" "HELLO" < /dev/null)" = "HELLO" ]
set +e; env -i PATH="" "$T/w1_out.elf" < /dev/null; RC_NOARG=$?; set -e
[ "$RC_NOARG" -eq 1 ]

# 9. W1 real argv -> stderr (fd=2) text SYS_write under env -i PATH=""
"$C" "$DIR/w1_cli_stderr.gs" "$T/w1_err.elf" --cli --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/w1_err.elf" "ERR" < /dev/null 2>&1 1>/dev/null)" = "ERR" ]

echo "ABI_V2_LIVE_E2E=PASS checks=9/9 cli_b=$SZ_CLI fsdir_delta=16B crypto_delta=0B s8=[1,2,3,4] w1_out=HELLO w1_err=ERR env=empty"

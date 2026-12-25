#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$DIR"

SHA_BIN="$DIR/../bin/gs_sha256.elf"
GS_SHA256="${GS_SHA256:-$SHA_BIN}"
if [ ! -x "$GS_SHA256" ]; then
    echo "FAIL: gs_sha256.elf not executable at $GS_SHA256" >&2
    exit 1
fi

ok=0
fail=0
elf_count=0
zero_libc_count=0
dyn_sec=0

while IFS= read -r line; do
    [ -z "$line" ] && continue
    expected=${line%%  *}
    relpath=${line#*  }
    if [ ! -f "$relpath" ]; then
        echo "FAIL: missing $relpath" >&2
        fail=$((fail + 1))
        continue
    fi
    got_line=$(env -i PATH="" "$GS_SHA256" "$relpath")
    got=${got_line%% *}
    if [ "$got" = "$expected" ]; then
        ok=$((ok + 1))
    else
        echo "FAIL: sha256 mismatch $relpath expected=$expected got=$got" >&2
        fail=$((fail + 1))
    fi
done < "$DIR/SHA256SUMS"

for elf in \
    bin/native_application_composition_core.elf \
    bin/gs_machine_control_core.elf \
    bin/native_machine_linux_regions_verify_core.elf
do
    if [ ! -x "$elf" ]; then
        echo "FAIL: not executable $elf" >&2
        fail=$((fail + 1))
        continue
    fi
    magic=$(od -An -tx1 -N5 "$elf" | tr -d ' \n')
    if [ "$magic" = "7f454c4602" ]; then
        elf_count=$((elf_count + 1))
    else
        echo "FAIL: not ELF64 $elf magic=$magic" >&2
        fail=$((fail + 1))
        continue
    fi
    if readelf -l "$elf" 2>/dev/null | grep -q "INTERP\|DYNAMIC"; then
        dyn_sec=$((dyn_sec + 1))
        fail=$((fail + 1))
    elif readelf -d "$elf" 2>/dev/null | grep -q "(NEEDED)\|DYNAMIC"; then
        dyn_sec=$((dyn_sec + 1))
        fail=$((fail + 1))
    else
        zero_libc_count=$((zero_libc_count + 1))
    fi
done

js_mjs_count=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l | tr -d ' ')
mcpbackup_count=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l | tr -d ' ')
if [ "$js_mjs_count" -ne 0 ] || [ "$mcpbackup_count" -ne 0 ]; then
    fail=$((fail + 1))
fi

echo "ELF64_COUNT=${elf_count}/3"
echo "ZERO_LIBC_COUNT=${zero_libc_count}/3"
echo "DYN_SEC=${dyn_sec}"
echo "JS_MJS_COUNT=${js_mjs_count}"
echo "MCPBACKUP_COUNT=${mcpbackup_count}"

if [ "$fail" -eq 0 ] && [ "$ok" -eq 8 ] && [ "$elf_count" -eq 3 ] && [ "$zero_libc_count" -eq 3 ]; then
    echo "VERIFY_ALL_3=PASS ok=${ok} fail=${fail}"
    exit 0
else
    echo "VERIFY_ALL_3=FAIL ok=${ok} fail=${fail}" >&2
    exit 1
fi

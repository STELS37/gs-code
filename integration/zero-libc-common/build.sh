#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
RT_FS="/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_fs.s"
RT_ARENA="/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_arena.s"
RT_PROC="/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_proc.s"
RT_CRYPTO="/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_crypto.s"
TMP_BUILD="$(mktemp -d /tmp/gs-int-common-build.XXXXXX)"
trap 'rm -rf "$TMP_BUILD"' EXIT

as --64 "$RT_FS"     -o "$TMP_BUILD/gs_rt_fs.o"
as --64 "$RT_ARENA"  -o "$TMP_BUILD/gs_rt_arena.o"
as --64 "$RT_PROC"   -o "$TMP_BUILD/gs_rt_proc.o"
as --64 "$RT_CRYPTO" -o "$TMP_BUILD/gs_rt_crypto.o"

TARGETS=(
    gs_int_sha256_verify
    gs_int_elf_audit
    gs_int_parity_gate
    gs_int_tree_verify
)

for name in "${TARGETS[@]}"; do
    OUT="$DIR/${name}.elf"
    gcc -O2 -nostdlib -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables \
        -Wall -Wextra -Werror -c "$DIR/${name}.c" -o "$TMP_BUILD/${name}.o"
    ld -static -nostdlib --build-id=none -z noexecstack -e _start \
        "$TMP_BUILD/${name}.o" "$TMP_BUILD/gs_rt_fs.o" "$TMP_BUILD/gs_rt_arena.o" \
        "$TMP_BUILD/gs_rt_proc.o" "$TMP_BUILD/gs_rt_crypto.o" -o "$OUT"
    strip --strip-all "$OUT"
    chmod 755 "$OUT"

    ld -static -nostdlib --build-id=none -z noexecstack -e _start \
        "$TMP_BUILD/${name}.o" "$TMP_BUILD/gs_rt_fs.o" "$TMP_BUILD/gs_rt_arena.o" \
        "$TMP_BUILD/gs_rt_proc.o" "$TMP_BUILD/gs_rt_crypto.o" -o "$TMP_BUILD/${name}.2.elf"
    strip --strip-all "$TMP_BUILD/${name}.2.elf"

    H1="$(sha256sum "$OUT" | awk '{print $1}')"
    H2="$(sha256sum "$TMP_BUILD/${name}.2.elf" | awk '{print $1}')"
    SZ="$(stat -c%s "$OUT")"
    if [[ "$H1" != "$H2" ]]; then
        echo "DET=false ${name} $H1 != $H2" >&2
        exit 1
    fi
    INTERP="$(readelf -lW "$OUT" | grep -c 'INTERP' || true)"
    DYN_SEC="$(readelf -SW "$OUT" | grep -c '\.dynamic' || true)"
    NEEDED="$(readelf -dW "$OUT" 2>/dev/null | grep -c 'NEEDED' || true)"
    if [[ "$INTERP" != "0" || "$DYN_SEC" != "0" || "$NEEDED" != "0" ]]; then
        echo "ELF_CHECK_FAIL ${name} INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED" >&2
        exit 1
    fi
    echo "DET=true ${name}.elf size=$SZ sha256=$H1 INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
done

(cd "$DIR" && sha256sum \
    gs_int_common.h \
    gs_int_sha256_verify.c gs_int_sha256_verify.elf \
    gs_int_elf_audit.c gs_int_elf_audit.elf \
    gs_int_parity_gate.c gs_int_parity_gate.elf \
    gs_int_tree_verify.c gs_int_tree_verify.elf \
    build.sh > SHA256SUMS)

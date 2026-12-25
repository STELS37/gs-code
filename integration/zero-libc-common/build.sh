#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../.." && pwd)"
COMPILE="$ROOT/scripts/gs-selfhost-compile.sh"
TMP_BUILD="$(mktemp -d /tmp/gs-int-common-build.XXXXXX)"
trap 'rm -rf "$TMP_BUILD"' EXIT

TARGETS=(
    gs_int_sha256_verify
    gs_int_elf_audit
    gs_int_parity_gate
    gs_int_tree_verify
)

for name in "${TARGETS[@]}"; do
    OUT="$DIR/${name}.elf"
    "$COMPILE" "$DIR/${name}.gs" "$OUT" --cli --regions 0 --scalars 1 --scalar-result
    "$COMPILE" "$DIR/${name}.gs" "$TMP_BUILD/${name}.2.elf" --cli --regions 0 --scalars 1 --scalar-result
    chmod 755 "$OUT"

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
    gs_int_sha256_verify.gs gs_int_sha256_verify.elf \
    gs_int_elf_audit.gs gs_int_elf_audit.elf \
    gs_int_parity_gate.gs gs_int_parity_gate.elf \
    gs_int_tree_verify.gs gs_int_tree_verify.elf \
    build.sh > SHA256SUMS)

#!/bin/sh
set -eu
ROOT="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$ROOT/../../.." && pwd)"
cd "$ROOT"
TMPDIR_WORK="$(mktemp -d /tmp/gs-wave81-90.XXXXXX)"
trap 'rm -rf "$TMPDIR_WORK"' EXIT

GS_SUITES_S4="native_resources native_scram native_websocket_socket native_parser_graph native_tensor_wasm_residency native_greenchat_slices"
GS_SUITES_S5="native_context_membership native_language_model native_diagnostics native_compression"
: > SHA256SUMS

for S in $GS_SUITES_S4; do
    SRC="$S/$S""_core_harness.gs"
    ELF="$S/$S""_core_harness.elf"
    CHK="$TMPDIR_WORK/$S""_det.elf"

    sh "$REPO_ROOT/scripts/gs-build.sh" "$ROOT/$SRC" "$ROOT/$ELF" --regions 0 --scalars 4 --scalar-result
    sh "$REPO_ROOT/scripts/gs-build.sh" "$ROOT/$SRC" "$CHK" --regions 0 --scalars 4 --scalar-result

    cmp -s "$ELF" "$CHK" && DET="true" || DET="false"
    chmod 0755 "$ELF"
    SIZE="$(stat -c%s "$ELF")"
    INTERP="$(readelf -lW "$ELF" | grep -c 'INTERP' || true)"
    DYN="$(readelf -S "$ELF" | grep -c 'DYNAMIC' || true)"
    NEEDED="$(readelf -d "$ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
    echo "GS_SUITE=$S SIZE=$SIZE DET=$DET INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED"
    test "$DET" = "true"
    OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
    [ -x "$OPS_ORACLE" ] || { echo "ERR: missing oracle $OPS_ORACLE" >&2; exit 1; }
    _p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
    _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$INTERP"; _p32 "$DYN"; _p32 "$NEEDED"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
    set -- $_res
    test "${1:-2}" = "0" && test "${2:-0}" = "1"
    sha256sum "$SRC" "$ELF" >> SHA256SUMS
done

for S in $GS_SUITES_S5; do
    SRC="$S/$S""_core_harness.gs"
    ELF="$S/$S""_core_harness.elf"
    CHK="$TMPDIR_WORK/$S""_det.elf"

    sh "$REPO_ROOT/scripts/gs-build.sh" "$ROOT/$SRC" "$ROOT/$ELF" --regions 0 --scalars 5 --scalar-result
    sh "$REPO_ROOT/scripts/gs-build.sh" "$ROOT/$SRC" "$CHK" --regions 0 --scalars 5 --scalar-result

    cmp -s "$ELF" "$CHK" && DET="true" || DET="false"
    chmod 0755 "$ELF"
    SIZE="$(stat -c%s "$ELF")"
    INTERP="$(readelf -lW "$ELF" | grep -c 'INTERP' || true)"
    DYN="$(readelf -S "$ELF" | grep -c 'DYNAMIC' || true)"
    NEEDED="$(readelf -d "$ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
    echo "GS_SUITE=$S SIZE=$SIZE DET=$DET INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED"
    test "$DET" = "true"
    OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
    [ -x "$OPS_ORACLE" ] || { echo "ERR: missing oracle $OPS_ORACLE" >&2; exit 1; }
    _p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
    _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$INTERP"; _p32 "$DYN"; _p32 "$NEEDED"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
    set -- $_res
    test "${1:-2}" = "0" && test "${2:-0}" = "1"
    sha256sum "$SRC" "$ELF" >> SHA256SUMS
done

sha256sum build_all.sh >> SHA256SUMS
sha256sum -c SHA256SUMS

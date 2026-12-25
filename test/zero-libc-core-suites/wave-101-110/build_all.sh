#!/bin/sh
set -eu
ROOT="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$ROOT/../../.." && pwd)"
cd "$ROOT"
TMPDIR_WORK="$(mktemp -d /tmp/gs-wave101-110.XXXXXX)"
trap 'rm -rf "$TMPDIR_WORK"' EXIT

GS_SUITES="native_tensor_portfolio native_state_maintenance evolution_knowledge_exchange evolution_generalize native_journal_object_pages native_material native_relations_store native_path native_crypto native_postgres_scram"
: > SHA256SUMS

for S in $GS_SUITES; do
    SRC="$S/${S}_core_harness.gs"
    ELF="$S/${S}_core_harness.elf"
    CHK="$TMPDIR_WORK/${S}_det.elf"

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
    test "$INTERP" -eq 0
    test "$DYN" -eq 0
    test "$NEEDED" -eq 0
    sha256sum "$SRC" "$ELF" >> SHA256SUMS
done

sha256sum build_all.sh >> SHA256SUMS
sha256sum -c SHA256SUMS

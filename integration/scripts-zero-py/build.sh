#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$DIR/../.." && pwd)"
TMP="$(mktemp -d /tmp/gs_std_sem_index_build.XXXXXX)"
trap 'rm -rf "$TMP"' EXIT

"$REPO/scripts/gs-selfhost-compile.sh" "$DIR/gs_std_sem_index.gs" "$TMP/b1.elf" --cli --no-isolate >/dev/null
"$REPO/scripts/gs-selfhost-compile.sh" "$DIR/gs_std_sem_index.gs" "$TMP/b2.elf" --cli --no-isolate >/dev/null

H1="$(sha256sum "$TMP/b1.elf" | cut -d' ' -f1)"
H2="$(sha256sum "$TMP/b2.elf" | cut -d' ' -f1)"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)" >&2
  exit 1
fi

cp -f "$TMP/b1.elf" "$DIR/gs_std_sem_index.elf"
chmod 0755 "$DIR/gs_std_sem_index.elf" "$DIR/build.sh"

INTERP="$(readelf -l "$DIR/gs_std_sem_index.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_std_sem_index.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_std_sem_index.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
test "$INTERP" = "0" && test "$DYN_SEC" = "0" && test "$NEEDED" = "0"

(cd "$DIR" && sha256sum build.sh gs_std_sem_index.gs gs_std_sem_index.elf > SHA256SUMS && chmod 0644 SHA256SUMS && sha256sum -c SHA256SUMS)

BYTES="$(stat -c%s "$DIR/gs_std_sem_index.elf")"
echo "BUILT gs_std_sem_index.elf bytes=$BYTES sha256=$H1 DET=true INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"

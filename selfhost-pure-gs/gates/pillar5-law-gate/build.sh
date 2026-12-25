#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
NAME="pillar5_law_gate"
GS_BUILD="$ROOT/scripts/gs-build.sh"

TMP1="$(mktemp)"
TMP2="$(mktemp)"
trap 'rm -f "$TMP1" "$TMP2"' EXIT

"$GS_BUILD" "$HERE/$NAME.gs" "$TMP1" --ordinal -1 --regions 0 --scalars 0 --scalar-result >/dev/null
"$GS_BUILD" "$HERE/$NAME.gs" "$TMP2" --ordinal -1 --regions 0 --scalars 0 --scalar-result >/dev/null

H1="$(sha256sum "$TMP1" | awk '{print $1}')"
H2="$(sha256sum "$TMP2" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false $H1 != $H2" >&2
  exit 1
fi
cp "$TMP1" "$HERE/$NAME.elf"
chmod +x "$HERE/$NAME.elf"

INTERP="$(readelf -l "$HERE/$NAME.elf" 2>/dev/null | grep -c INTERP || true)"
DYN_SEC="$(readelf -S "$HERE/$NAME.elf" 2>/dev/null | grep -c DYNAMIC || true)"
NEEDED="$(readelf -d "$HERE/$NAME.elf" 2>/dev/null | grep -c NEEDED || true)"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  echo "ELF_CHECK_FAIL INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED" >&2
  exit 1
fi

env -i PATH="" "$HERE/$NAME.elf"
(cd "$HERE" && sha256sum "$NAME.gs" "$NAME.elf" build.sh fixtures/*.law > SHA256SUMS)
echo "DET=true SHA256=$H1"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"

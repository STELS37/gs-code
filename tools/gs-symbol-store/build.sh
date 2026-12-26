#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$DIR/../.." && pwd)"
GS_SEED="${GS_SEED:-$ROOT/bootstrap/gs-seed.x86_64.elf}"
CAS_DIR="${GS_CAS_DIR:-$ROOT/.gs-cache/cas}"

[ -x "$GS_SEED" ] || { echo "FAIL: missing bootstrap seed $GS_SEED" >&2; exit 1; }
mkdir -p "$CAS_DIR"

TMP1="$(mktemp -d)"
TMP2="$(mktemp -d)"
trap 'rm -rf "$TMP1" "$TMP2"' EXIT HUP INT TERM

build_one() {
  NAME="$1"
  SRC="$DIR/$NAME.gs"
  OUT="$CAS_DIR/$NAME.elf"
  [ -f "$SRC" ] || { echo "FAIL: missing source $SRC" >&2; exit 1; }

  env -i PATH=/usr/bin:/bin "$GS_SEED" --det-compile "$SRC" "$TMP1/$NAME.elf" --cli --no-isolate >/dev/null
  env -i PATH=/usr/bin:/bin "$GS_SEED" --det-compile "$SRC" "$TMP2/$NAME.elf" --cli --no-isolate >/dev/null

  H1="$(sha256sum "$TMP1/$NAME.elf" | cut -d' ' -f1)"
  H2="$(sha256sum "$TMP2/$NAME.elf" | cut -d' ' -f1)"
  [ "$H1" = "$H2" ] || { echo "DET=false $NAME ($H1 != $H2)" >&2; exit 1; }

  INTERP_CNT="$(readelf -l "$TMP1/$NAME.elf" | grep -c 'INTERP' || true)"
  DYN_CNT="$(readelf -S "$TMP1/$NAME.elf" | grep -c 'DYNAMIC' || true)"
  NEEDED_CNT="$(readelf -d "$TMP1/$NAME.elf" 2>/dev/null | grep -c '(NEEDED)' || true)"
  if [ "$INTERP_CNT" != "0" ] || [ "$DYN_CNT" != "0" ] || [ "$NEEDED_CNT" != "0" ]; then
    echo "FAIL: $NAME.elf is not zero-libc static! INTERP=$INTERP_CNT DYN=$DYN_CNT NEEDED=$NEEDED_CNT" >&2
    exit 1
  fi

  cp -f "$TMP1/$NAME.elf" "$OUT"
  chmod 0755 "$OUT"
  SZ="$(wc -c < "$OUT" | tr -d ' ')"
  echo "TARGET=$NAME OUT=$OUT DET=true sha256=$H1 INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT size=$SZ"
}

if [ "$#" -gt 0 ]; then
  for target in "$@"; do
    build_one "$target"
  done
else
  build_one gs_symstore_dag
  build_one gs_symstore_engine
fi

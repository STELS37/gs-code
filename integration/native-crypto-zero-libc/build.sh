#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
REPO="$DIR/../.."
BUILD_DIR=$(mktemp -d /tmp/gs-crypto-contract-build.XXXXXX)
trap 'rm -rf "$BUILD_DIR"' EXIT

cd "$REPO"
./scripts/gs-selfhost-compile.sh "$DIR/native_crypto_contract_gate.gs" "$BUILD_DIR/b1.elf" --cli --no-isolate
./scripts/gs-selfhost-compile.sh "$DIR/native_crypto_contract_gate.gs" "$BUILD_DIR/b2.elf" --cli --no-isolate

H1=$(sha256sum "$BUILD_DIR/b1.elf" | awk '{print $1}')
H2=$(sha256sum "$BUILD_DIR/b2.elf" | awk '{print $1}')
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true"

cp "$BUILD_DIR/b1.elf" "$DIR/native_crypto_contract_gate.elf"
chmod 0755 "$DIR/native_crypto_contract_gate.elf"

READELF_OUT=$(readelf -l -d "$DIR/native_crypto_contract_gate.elf" 2>&1)
INTERP_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c 'INTERP' || true)
DYN_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c 'DYNAMIC' || true)
NEEDED_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c '(NEEDED)' || true)
echo "CRYPTO_ELF_CHECK INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT"
test "$INTERP_CNT" -eq 0
test "$DYN_CNT" -eq 0
test "$NEEDED_CNT" -eq 0

cd "$DIR"
sha256sum native_crypto_contract_gate.gs native_crypto_contract_gate.elf build.sh > "$DIR/SHA256SUMS"
echo "CRYPTO_BUILD_OK"

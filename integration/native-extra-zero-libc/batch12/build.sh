#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd ../../.. && pwd)"
bash "$ROOT/scripts/gs-selfhost-compile.sh" native_constructive_affine_gate.gs native_constructive_affine_gate.elf \
  --ordinal -1 --regions 2 --scalars 1 --region-result --geo 8,8,0,0,0,0,0,0
sha256sum build.sh native_constructive_affine_gate.gs native_constructive_affine_gate.elf > SHA256SUMS

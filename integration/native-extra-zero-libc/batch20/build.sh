#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd ../../.. && pwd)"
bash "$ROOT/scripts/gs-selfhost-compile.sh" native_split_distinct_gate.gs native_split_distinct_gate.elf \
  --ordinal -1 --regions 2 --scalars 1 --region-result --geo 8,8,0,0,0,0,0,0
sha256sum build.sh native_split_distinct_gate.gs native_split_distinct_gate.elf > SHA256SUMS

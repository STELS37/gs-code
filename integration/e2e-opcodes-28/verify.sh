#!/bin/sh
set -eu
cd "$(dirname "$0")"
sha256sum -c SHA256SUMS
env -i PATH="" ./gs_e2e_opcodes_28_gate.elf ./e2e_opcodes_28.elf

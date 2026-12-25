#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
BUILD_DIR="$(mktemp -d)"
trap 'rm -rf "$BUILD_DIR"' EXIT
CFLAGS=(-O2 -Wall -Wextra -Werror -fno-pie -no-pie -fno-stack-protector -fno-asynchronous-unwind-tables -ffreestanding -nostdlib -nostartfiles)
find "$ROOT" -name '*.mcpbackup.*' -delete
gcc "${CFLAGS[@]}" -c "$ROOT/gs_agent_ecosystem_gate.c" -o "$BUILD_DIR/gs_agent_ecosystem_gate.o"
ld -static --build-id=none -z noexecstack --gc-sections -s -o "$ROOT/gs_agent_ecosystem_gate.elf" "$BUILD_DIR/gs_agent_ecosystem_gate.o"
ld -static --build-id=none -z noexecstack --gc-sections -s -o "$BUILD_DIR/gs_agent_ecosystem_gate_repro.elf" "$BUILD_DIR/gs_agent_ecosystem_gate.o"
H1="$(sha256sum "$ROOT/gs_agent_ecosystem_gate.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_DIR/gs_agent_ecosystem_gate_repro.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then echo "DET=false gs_agent_ecosystem_gate" >&2; exit 1; fi
chmod 755 "$ROOT/gs_agent_ecosystem_gate.elf"
INTERP="$(readelf -l "$ROOT/gs_agent_ecosystem_gate.elf" | grep -c INTERP || true)"
DYN="$(readelf -S "$ROOT/gs_agent_ecosystem_gate.elf" | grep -c DYNAMIC || true)"
NEEDED="$(readelf -d "$ROOT/gs_agent_ecosystem_gate.elf" 2>/dev/null | grep -c NEEDED || true)"
SZ="$(stat -c %s "$ROOT/gs_agent_ecosystem_gate.elf")"
echo "BUILT gs_agent_ecosystem_gate.elf bytes=$SZ sha8=${H1:0:8} DET=true INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED"

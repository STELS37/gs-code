# `nintendo-fds-qd-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 validator for Nintendo Famicom Disk System QuickDisk (`.qd`) disk-side block framing, `*NINTENDO-HVC*` info block, and file-count headers.

## Validated Rules
- Buffer length in `62..512` (56-byte Disk Info + 2-byte CRC-16 + 2-byte File Amount + 2-byte CRC-16).
- Block `0x01` (Disk Info, `0x00..0x37` + CRC placeholder `0x38..0x39`):
  - Exact block type `0x01`.
  - Exact 14-byte ASCII signature `"*NINTENDO-HVC*"` (`0x01..0x0E`).
  - 3-byte printable ASCII `game_name` (`0x10..0x12`, `32..126`).
  - Printable ASCII `game_type` (`0x13`, `32..126`).
  - `side_num` in `{0, 1}` (`0x15`).
- Block `0x02` (File Amount, `0x3A..0x3B` + CRC placeholder `0x3C..0x3D`):
  - Exact block type `0x02`.
  - `file_amount <= 64` (`0x3B`).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/nintendo-fds-qd-pure-gs/nintendo_fds_qd_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nintendo-fds-qd-pure-gs/nintendo_fds_qd_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/nintendo-fds-qd-pure-gs/nintendo_fds_qd_pure_gs_gate.elf > out.bin
```

## Self-Test Summary
- `48/48 PASS` (`magic_tag = 0x46445321` `"FDS!"` / `1178882849`, `all_ok = 1`).
- Static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- Deterministic 2x build & runtime SHA-256 parity under `env -i PATH=""`.

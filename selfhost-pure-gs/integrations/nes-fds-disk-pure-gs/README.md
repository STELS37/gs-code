# nes-fds-disk-pure-gs

Standalone deterministic Pure-GS zero-libc validator for Nintendo Famicom Disk System (`.fds`) images (fwNES 16-byte header and 56-byte Disk Info Block `*NINTENDO-HVC*`).

## Validated Structure & Guards
- Minimum length guard: `buf_len >= 72` (`16` byte fwNES header + `56` byte Disk Info Block).
- fwNES header (bytes `0..15`):
  - Exact magic `"FDS\x1a"` (`0x46 0x44 0x53 0x1A`).
  - `num_sides` in `1..8`.
  - Reserved bytes `5..15` must all be `0x00`.
- Disk Info Block (bytes `16..71`):
  - Block code `0x01`.
  - Exact 14-byte verification string `"*NINTENDO-HVC*"`.
  - Manufacturer code in `1..254` (rejects `0x00` and `0xFF`).
  - 3-byte game name (printable ASCII `0x20..0x7E`).
  - Disk type allowlist (`0x00`, `0x20`, `0x45`, `0x46`, `0x47`).
  - Version in `0..99`.
  - Side number in `0..1` and disk number in `0..7` with `disk_num * 2 + side_num < num_sides`.
  - Trailing check byte at offset `71` must be `0x00`.
- Size verification:
  - Full-disk mode (`mode == 0`): `buf_len >= 16 + num_sides * 65500`.
  - Header+info mode (`mode == 1`): `buf_len >= 72`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/nes-fds-disk-pure-gs/nes_fds_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nes-fds-disk-pure-gs/nes_fds_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Self-test output slots: `[0..47]` per-check flags (`1` = PASS), `[60]` = passed (`48`), `[61]` = total (`48`).

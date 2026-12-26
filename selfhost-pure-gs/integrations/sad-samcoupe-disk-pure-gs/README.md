# sad-samcoupe-disk-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for **SAM Coupé (`.sad`)** disk image 22-byte headers and geometry.

## Checks Enforced

- 22-byte header (`0x00..0x15`):
  - Exact 18-byte ASCII signature `"Aley's disk backup"`.
  - `sides` in `{1, 2}`.
  - `tracks` in `1..85`.
  - `sectors_per_track` in `1..32`.
  - `sector_size_div64` in `{2, 4, 8, 16}` (sector size `div64 * 64` in `{128, 256, 512, 1024}`).
- Size verification (overflow-safe max `5,570,582` bytes, zero bit-31 overflow):
  - Exact-size mode (`exact_mode == 1`): `buf_len == 22 + sides * tracks * sectors_per_track * (sector_size_div64 * 64)`.
  - Header-only slice mode (`exact_mode == 0`): `buf_len == 22`.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sad-samcoupe-disk-pure-gs/sad_samcoupe_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sad-samcoupe-disk-pure-gs/sad_samcoupe_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/sad-samcoupe-disk-pure-gs/sad_samcoupe_disk_pure_gs_gate.elf > out.bin
```

- Binary: `sad_samcoupe_disk_pure_gs_gate.elf` (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- ELF SHA-256: ``
- Output SHA-256 (2-run parity): ``
- Self-tests: `48/48 PASS` (`magic_tag=0x53414421` / `1396786209`, `all_ok=1`)

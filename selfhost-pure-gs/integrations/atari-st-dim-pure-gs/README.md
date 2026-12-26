# `atari-st-dim-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 validator for Atari ST FastCopy `.dim` 32-byte disk headers (`0x00..0x1F`) and floppy geometry.

## Validated Rules
- Buffer length in `32..512`.
- BE16 `magic == 0x4242` (`"BB"`, `0x00..0x01`).
- `used_sectors_flag` in `{0, 1}` (`0x02`).
- BE16 `sectors_per_track` in `{9, 10, 11, 18}` (`0x04..0x05`).
- BE16 `sides` in `{1, 2}` (`0x06..0x07`).
- BE16 `start_track <= end_track` (`0x08..0x09`) and `end_track` in `0..85` (`0x0A..0x0B`).
- BE16 `sector_size` in `{512, 1024}` (`0x0C..0x0D`).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/atari-st-dim-pure-gs/atari_st_dim_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/atari-st-dim-pure-gs/atari_st_dim_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/atari-st-dim-pure-gs/atari_st_dim_pure_gs_gate.elf > out.bin
```

## Self-Test Summary
- `48/48 PASS` (`magic_tag = 0x44494D21` `"DIM!"` / `1145654561`, `all_ok = 1`).
- Static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- Deterministic 2x build & runtime SHA-256 parity under `env -i PATH=""`.

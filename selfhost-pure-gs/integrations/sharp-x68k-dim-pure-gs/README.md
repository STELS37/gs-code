# `sharp-x68k-dim-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 validator for Sharp X68000 `.dim` 256-byte `DIFC HEADER` disk image headers and track-present bitmaps.

## Validated Rules
- Buffer length `>= 256`.
- `media_byte` (`0x00`) in `{0x00 (2HD), 0x01 (2HS), 0x02 (2HC), 0x03 (2HDE), 0x09 (2HQ), 0x11 (N88-BASIC)}`.
- 170-byte `track_bitmap` (`0x01..0xAA`): each byte strictly in `{0, 1}`.
- Exact 11-byte ASCII magic `"DIFC HEADER"` at `0xAB..0xB5`.
- 74 zeroed reserved/padding bytes at `0xB6..0xFF`.
- Overflow-safe bounds: `track_size` in `1..65536` and `256 + popcount(track_bitmap) * track_size <= buf_len`.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sharp-x68k-dim-pure-gs/sharp_x68k_dim_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sharp-x68k-dim-pure-gs/sharp_x68k_dim_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/sharp-x68k-dim-pure-gs/sharp_x68k_dim_pure_gs_gate.elf > out.bin
```

## Self-Test Summary
- `48/48 PASS` (`magic_tag = 0x44494621` `"DIF!"` / `1145652769`, `all_ok = 1`).
- Static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- Deterministic 2x build & runtime SHA-256 parity under `env -i PATH=""`.

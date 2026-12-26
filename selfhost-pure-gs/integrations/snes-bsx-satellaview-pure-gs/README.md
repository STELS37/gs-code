# snes-bsx-satellaview-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for SNES Satellaview BS-X (`.bs`) 64-byte broadcast headers (`0x7FB0..0x7FEF` mapped at `0x00..0x3F`).

## Coverage
- Strict 64-byte bounds and byte-range (`0..255`) checks.
- `0x10..0x1F`: 16-byte printable ASCII / Shift-JIS title (non-empty, rejects control/invalid bytes).
- `0x26..0x27`: broadcast `month` (`1..12`) and `day` (`1..31`).
- `0x28`: `rom_speed_map` low nibble (`0..3`).
- `0x29`: `program_type` (`0..3`).
- `0x2A`: `fixed_0x33` (`0x33` or `0x00`).
- `0x2C..0x2F`: LE16 `checksum_comp` and `checksum` (`checksum + checksum_comp == 0xFFFF`).
- `44/44` self-test suite (14 positive + 30 negative).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/snes-bsx-satellaview-pure-gs/snes_bsx_satellaview_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/snes-bsx-satellaview-pure-gs/snes_bsx_satellaview_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

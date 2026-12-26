# smd-genesis-rom-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the **Sega Mega Drive / Genesis** 256-byte cartridge header (at offset `0x100` in a `>= 512`-byte ROM image or standalone 256-byte header buffer).

## Checks enforced
- Buffer framing: accepts standalone 256-byte header (`hdr_off = 0`) or `>= 512`-byte ROM (`hdr_off = 0x100`); rejects truncation (`< 256` or `256 < len < 512`).
- 16-byte console string (`0x00..0x0F`): exact `"SEGA MEGA DRIVE "` or `"SEGA GENESIS    "`.
- 16-byte copyright (`0x10..0x1F`), 48-byte domestic title (`0x20..0x4F`), 48-byte overseas title (`0x50..0x7F`): printable ASCII (`0x20..0x7E`).
- 14-byte serial (`0x80..0x8D`): exact `"GM "` or `"AL "` prefix with printable ASCII body.
- BE16 checksum (`0x8E..0x8F`) extracted without sign extension.
- BE32 `rom_start` (`0xA0..0xA3`) must equal `0`.
- BE32 `rom_end` (`0xA4..0xA7`) bit-31 guard (`high_byte < 128`) and `rom_end >= 511`.
- BE32 `ram_start` / `ram_end` (`0xA8..0xAF`) bit-31 guard and `ram_start <= ram_end`.
- 3-byte region code (`0xF0..0xF2`): either non-empty `'J'`/`'U'`/`'E'`/`' '` combination or single hex digit (`'0'..'9'`/`'A'..'F'`) followed by spaces.

## Build & Run
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/smd-genesis-rom-pure-gs/smd_genesis_rom_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/smd-genesis-rom-pure-gs/smd_genesis_rom_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs a 32,768-byte little-endian `s:ints` region with `<8i` summary at word index `7936` and 50 per-check pass/fail flags at word indices `7944..7993`.

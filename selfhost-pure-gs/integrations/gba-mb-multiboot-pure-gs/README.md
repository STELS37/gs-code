# gba-mb-multiboot-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for the Game Boy Advance Multiboot (`.mb`) 192-byte ARM7TDMI header (`0x00..0xBF`, with optional `0xC0..0xC3` `ram_entry_point`).

## Validated Fields

- **Length**: `buf_len >= 192` (reject truncation -> error `1`)
- **`rom_entry` (`0x03`)**: `0xEA` ARM unconditional branch (`B`) opcode (error `2`)
- **`fixed_0x96` (`0xB2`)**: `0x96` (error `3`)
- **`main_unit_code` (`0xB3`)**: `0x00` (error `4`)
- **`device_type` (`0xB4`)**: raw byte included in header complement checksum
- **`game_title` (`0xA0..0xAB`, 12 B)**: uppercase ASCII (`A-Z`, `0-9`, space, `-`, `_`) or NUL (`0x00`) (error `5`)
- **`game_code` (`0xAC..0xAF`, 4 B)**: uppercase ASCII (`A-Z`, `0-9`) or NUL (`0x00`) (error `6`)
- **`maker_code` (`0xB0..0xB1`, 2 B)**: uppercase ASCII (`A-Z`, `0-9`) or NUL (`0x00`) (error `7`)
- **Reserved (`0xBE..0xBF`)**: must be `0x00 0x00` (error `8`)
- **Complement check (`0xBD`)**: `(-(sum(0xA0..0xBC) + 0x19)) & 0xFF == buf[0xBD]` (error `9`)

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gba-mb-multiboot-pure-gs/gba_mb_multiboot_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gba-mb-multiboot-pure-gs/gba_mb_multiboot_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Runtime ABI & Self-Tests

- Stdin: 8-byte little-endian count (`8192`) followed by `8192` little-endian `i32` zero words.
- Stdout: `32768` bytes (`<8192i`): slots `[0..43]` per-check flags (`1=PASS`), `[60]=44` passed, `[61]=44` total.
- Built artifact: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`), `15,354 B`.
- Deterministic output SHA-256 (`env -i PATH=""`): `1c9afd565e003560d5358236b7ddfb94d8773655294d860d274932d4b92dfe9c`.

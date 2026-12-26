# coleco-col-rom-hdr-pure-gs

Deterministic Pure-GS zero-libc static ELF64 validator for ColecoVision `.col`/`.rom` cartridge headers (`0x00..0x24` mapped at CPU `0x8000`) and BIOS pointer tables.

## Validated Rules
- **Buffer bounds**: `32 <= buf_len <= 32768`.
- **`0x00..0x01` boot magic**: `0x55 0xAA` (show title screen) or `0xAA 0x55` (skip title screen).
- **`0x02..0x09` BIOS pointers**: LE16 `sprite_name_table`, `sprite_order_table`, `work_buffer`, `controller_map`.
- **`0x0A..0x0B` LE16 `start_game_addr`**: must be in `0x8000..0xFFFF`.
- **`0x0C..0x1F` Z80 `RST` vectors**: optional 20-byte region.
- **`0x24..` title metadata**: printable ASCII (`0x20..0x7E`); for `0x55 0xAA`, requires exactly two `'/'` separators producing non-empty `NAME/PUBLISHER/YEAR` segments bounded within `buf_len`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/coleco-col-rom-hdr-pure-gs/coleco_col_rom_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/coleco-col-rom-hdr-pure-gs/coleco_col_rom_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header at `s[7936..7943]`: `(all_ok, passed, total=44, first_fail_1based, det=1, zero_libc=1, ver=1, magic=0x434F4C01)`.

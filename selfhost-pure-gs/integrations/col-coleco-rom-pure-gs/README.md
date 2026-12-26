# col-coleco-rom-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for ColecoVision `.col` ROM headers (`>= 36` bytes):

- Magic: `0xAA 0x55` (standard BIOS title screen) or `0x55 0xAA` (test/skip-title)
- LE16 pointers: `local_sprite_tbl`, `sprite_order_tbl`, `work_area`, `controller_map`
- `start_game_addr` bounds: `0x8000..0xFFFF`
- 6 Z80 `RST` vector slots (`0x0C..0x1D`), IRQ (`0x1E`), and `nmi_vector` (`0x21`) opcode validation (`0x00`, `0xC3`, `0xC9`)
- Optional printable ASCII title string at `0x24+` (plain or 3-field `NAME/AUTHOR/YEAR`)

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/col-coleco-rom-pure-gs/col_coleco_rom_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/col-coleco-rom-pure-gs/col_coleco_rom_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Self-tests: `44/44 PASS` (14 positive + 30 negative), magic `0x434f4c31` (`"COL1"`)
- Static ELF64: `17434` bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- 2-run stdout SHA-256 parity (`env -i PATH=""`): `468d10d61aec6c35351eb5698ae40c4c0604bdf1d6117ca3a546a9d1b6dc8430`

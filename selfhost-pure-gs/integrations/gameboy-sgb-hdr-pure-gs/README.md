# gameboy-sgb-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for Game Boy / Super Game Boy 80-byte cartridge headers (`0x0100..0x014F` mapped at `0x00..0x4F`).

## Coverage
- Strict 80-byte bounds and byte-range (`0..255`) validation.
- Exact 48-byte Nintendo logo bitmap verification (`0x04..0x33`).
- Uppercase ASCII title check (`0x34..0x42`), `cgb_flag` (`0x43`: `0x00`/`0x80`/`0xC0`/title ASCII), `sgb_flag` (`0x46`: `0x00`/`0x03`), `rom_size_code` (`0x48`: `0..8`), `ram_size_code` (`0x49`: `0..5`), and `dest_code` (`0x4A`: `0..1`).
- Header complement checksum `x = (x - b - 1) & 0xFF` over `0x34..0x4C` == `buf[0x4D]`.
- `44/44` self-test suite (14 positive + 30 negative).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gameboy-sgb-hdr-pure-gs/gameboy_sgb_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gameboy-sgb-hdr-pure-gs/gameboy_sgb_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

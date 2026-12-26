# snes-copier-fig-pure-gs

Pure-GS static zero-libc ELF64 validator for the SNES Pro Fighter / Super Magicom `.fig` 512-byte copier header and SRAM/HiROM mode descriptor.

## Validated invariants
- Header length `>= 512` bytes (`0x00..0x1FF`).
- LE16 `rom_size_8k` in `1..1024`.
- `multi_flag` (`0x02`) in `{0x00, 0x40}`.
- `hirom_flag` (`0x03`) in `{0x00, 0x80}`.
- `dsp_sram_mode` (`0x04..0x05`) allowlist: `{0x0000, 0x7783, 0xDD02, 0xF783, 0xFD82, 0x4783, 0x1102}`.
- Strict zeroed padding (`0x06..0x1FF`, 506 bytes).

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `snes_copier_fig_pure_gs_gate.elf` (`` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF / 2x build parity SHA-256: ``
- Self-tests: `44/44 PASS` (`MAGIC=0x46494730`, `DET_SUM=990`)
- 2x runtime parity SHA-256 (`env -i PATH=""`, 32,768 B stdout): ``

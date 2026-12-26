# gamecube-dol-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for the Nintendo GameCube/Wii `.dol` 256-byte executable header and 18-section table (7 text + 11 data).

## Validated invariants
- Header length `>= 256` bytes (`0x00..0xFF`).
- Zeroed padding (`0xE4..0xFF`, 28 bytes).
- Byte-level MEM1 (`0x80000000..0x817FFFFF`) and MEM2 (`0x90000000..0x93FFFFFF`) range checks with zero bit-31 signed shifts.
- BE32 `bss_addr`/`bss_size` (bit-31 safe; valid MEM1/MEM2 when `bss_size > 0`).
- BE32 `entry_point`: 4-byte aligned in MEM1/MEM2.
- Flat single-loop `iterate()` walk over all 18 sections: active sections (`size > 0`) must have `offset >= 0x100`, 32-byte alignment, `offset + size <= buf_len` (bit-31 safe), and valid MEM1/MEM2 `load_addr`.

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `gamecube_dol_hdr_pure_gs_gate.elf` (`` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF / 2x build parity SHA-256: ``
- Self-tests: `44/44 PASS` (`MAGIC=0x444f4c30`, `DET_SUM=990`)
- 2x runtime parity SHA-256 (`env -i PATH=""`, 32,768 B stdout): ``

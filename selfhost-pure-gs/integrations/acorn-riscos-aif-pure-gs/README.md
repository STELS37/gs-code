# acorn-riscos-aif-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for the Acorn RISC OS AIF executable 128-byte ARM header (`0x00..0x7F`) and section bounds.

- `decompress_code` (`0x00`), `self_reloc_code` (`0x04`): `BL` (`0xEBxxxxxx`) or `NOP` (`0xE1A00000`)
- `entry_point` (`0x0C`): non-zero
- `program_exit` (`0x10`): exact `0xEF000011` (`SWI OS_Exit`)
- `ro_size`, `rw_size`, `debug_size`, `zero_init_size`: bit-31 clear, overflow-safe subtraction bounds `ro_size + rw_size + debug_size <= buf_len`
- `debug_type` (`0x24`): `0..3`
- `image_base` (`0x28`): bit-31 clear, 4-byte aligned
- `address_mode` (`0x30`): `0`, `26`, or `32`
- Gate ABI: `geo=8192,0,0,0,0,0,0,0 --region-result`, summary magic `1095321140` (`"AIF4"`) at `words[7936]`
- Self-tests: `44/44 PASS`
- Build: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`

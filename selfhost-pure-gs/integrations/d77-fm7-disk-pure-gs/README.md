# d77-fm7-disk-pure-gs

Pure-GS static zero-libc ELF64 validator for the Fujitsu FM-7/FM-77 `.d77` floppy disk image 688-byte header and 164-entry track offset table.

## Validated invariants
- Header length `>= 688` bytes (`0x000..0x2AF`).
- 17-byte disk name (`0x00..0x10`): printable ASCII (`0x20..0x7E`) or NUL (`0x00`).
- 9-byte reserved block (`0x11..0x19`): all zeros.
- `write_protect` (`0x1A`) in `{0x00, 0x10}`.
- `media_type` (`0x1B`) in `{0x00, 0x10, 0x20, 0x30, 0x40}`.
- LE32 `disk_size` (`0x1C..0x1F`): bit-31 safe (`b3 < 128`), `>= 688`, exact match against `buf_len` in exact mode (`<= buf_len` otherwise).
- Flat single-loop `iterate()` walk of 164 LE32 track offsets (`0x20..0x2AF`): bit-31 safe, either `0` (absent) or `688 <= off < disk_size`.

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `d77_fm7_disk_pure_gs_gate.elf` (`` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF / 2x build parity SHA-256: ``
- Self-tests: `44/44 PASS` (`MAGIC=0x44373730`, `DET_SUM=990`)
- 2x runtime parity SHA-256 (`env -i PATH=""`, 32,768 B stdout): ``

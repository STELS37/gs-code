# dc-vmu-vms-pure-gs

Pure-GS static zero-libc ELF64 validator for the Sega Dreamcast VMU `.vms` 128-byte header, icon descriptor, and data-size bounds.

## Validated invariants
- Minimum header length `>= 128` bytes (`0x00..0x7F`).
- 16-byte VMU short description (`0x00..0x0F`) and 32-byte DC long description (`0x10..0x2F`): printable ASCII, Shift-JIS, or NUL.
- 16-byte creating app ID (`0x30..0x3F`): printable ASCII or NUL.
- LE16 `icon_count` in `1..3`, LE16 `anim_speed`, LE16 `eyecatch_type` in `0..3` (`0 / 8064 / 4544 / 2048` bytes), LE16 `crc16_xmodem`.
- Zeroed reserved padding (`0x4C..0x5F`, 20 bytes).
- LE32 `data_size` bit-31 safe, `<= 128000` bytes (200-block VMU), and `128 + icon_count*512 + eyecatch_size + data_size <= buf_len`.

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `dc_vmu_vms_pure_gs_gate.elf` (`` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF / 2x build parity SHA-256: ``
- Self-tests: `44/44 PASS` (`MAGIC=0x564d5530`, `DET_SUM=990`)
- 2x runtime parity SHA-256 (`env -i PATH=""`, 32,768 B stdout): ``

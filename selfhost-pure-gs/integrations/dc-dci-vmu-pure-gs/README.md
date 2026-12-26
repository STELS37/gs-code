# dc-dci-vmu-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Sega Dreamcast `.dci` Nexus/VMU 32-byte directory entry and save bounds.

## Scope
- Validates 32-byte `.dci` directory entry (`0x00..0x1F`): `file_type` in `{0x33, 0xCC}`, `copy_protect` in `{0x00, 0xFF}`, LE16 `first_block` in `0..255`.
- Validates 12-byte printable ASCII/space filename (`0x04..0x0F`), rejecting control/high bytes and all-space names.
- Validates 8-byte BCD timestamp (`century, year, month 1..12, day 1..31, hour 0..23, min 0..59, sec 0..59, dow 0..6`), rejecting non-BCD nibbles and out-of-range fields.
- Validates LE16 `file_size_blocks` (`1..200`), save bounds (`32 + file_size_blocks * 512 <= buf_len`), and LE16 `header_offset < file_size_blocks`.

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`env -i PATH=""`, 2x SHA-256 build parity).
- Zero-libc static ELF64: `` bytes, SHA-256 ``, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- Self-tests: `44/44 PASS` (Group 1: 16 framing/type/protect/first_block, Group 2: 14 filename/BCD, Group 3: 14 timestamp/size/bounds/header_offset).
- 2-run deterministic runtime parity (`env -i PATH=""`): ``.

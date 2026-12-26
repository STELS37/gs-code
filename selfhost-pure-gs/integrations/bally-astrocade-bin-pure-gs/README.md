# bally-astrocade-bin-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Bally Astrocade `.bin` cartridge `0x55` sentinel header, menu/dispatch vectors, and Z80 ROM bounds.

## Scope
- Validates sentinel byte `0x55` at `0x00`, ROM size allowlist (`2048, 4096, 8192`), LE16 `next_menu_ptr` (`0x0000` or `0x2000..0x3FFF`), and LE16 `entry_ptr` within `[0x2000, 0x2000 + rom_size)`.
- Validates `menu_count <= 8`, 16-byte NUL-terminated printable ASCII title (no post-NUL nonzero garbage), and rejects blank all-`0x00`/all-`0xFF` payload windows.

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`env -i PATH=""`, 2x SHA-256 build parity).
- Zero-libc static ELF64: `` bytes, SHA-256 ``, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- Self-tests: `44/44 PASS` (Group 1: 16 sentinel/size/truncation, Group 2: 14 menu/entry Z80 pointers, Group 3: 14 menu_count/title/payload).
- 2-run deterministic runtime parity (`env -i PATH=""`): ``.

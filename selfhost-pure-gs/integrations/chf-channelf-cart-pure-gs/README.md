# chf-channelf-cart-pure-gs

Standalone pure-GS zero-libc static ELF64 parser and security validator for Fairchild Channel F `.chf`/`.bin` cartridge ROM headers (base address `0x0800`) and F8 entry-point checks.

## Validated Layout (16-byte header)
- `0x00`: exact cartridge marker `0x55`
- `0x01`: hint/flags byte allowlist (`0x00, 0x02, 0x08, 0x2B, 0x2C, 0x55`)
- `0x02..0x0F`: F8 entry opcode allowlist (`PI=0x28, JMP=0x29, LI=0x20, CLR=0x70, LISU=0xD0, LIS=0x16`), `PI`/`JMP` target bounds in `[0x0800, 0x0800 + rom_size)`, blank all-`0x00`/all-`0xFF` rejection
- `rom_size` allowlist: `2048, 3072, 4096, 6144, 8192, 16384`

## Self-Test Gate
- Binary: `chf_channelf_cart_pure_gs_gate.elf` (` B`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- Vectors: `44/44 PASS` — `(1, 44, 44, 0, 16, 14, 14, 0x43484631)`
  - Group A (16): framing, `rom_size` allowlist, `0x55` marker
  - Group B (14): `0x01` hint/flags allowlist, `0x02` F8 entry opcodes
  - Group C (14): F8 `PI`/`JMP` target bounds, blank all-`0x00`/all-`0xFF` guards
- 2-run SHA-256 parity (`env -i PATH=""`): ``

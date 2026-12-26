# gamate-rom-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for Bit Corp Gamate (`.bin`) 16-byte cartridge ROM headers, 6502 interrupt/reset vectors, and header checksums.

## Scope & Validation Rules
- 16-byte header length and container cap check (`16..16777216` bytes, with `rom_size_kb * 1024 <= buf_len`).
- Magic signature (`0x00..0x01`): `'G'\0` (`0x47 0x00`) or `"GB"` (`0x47 0x42`).
- LE16 `rom_size_kb` (`0x02..0x03`) allowlist: `{16, 32, 64, 128, 256, 512}`.
- LE16 `entry_addr` (`0x04..0x05`), `nmi_vector` (`0x06..0x07`), and `irq_vector` (`0x08..0x09`): must be in `0x6000..0xFFFF`.
- `bank_flags` (`0x0A`): low 4 bits allowed (`0x00..0x0F`), reserved upper bits `0xF0` must be zero.
- Reserved bytes (`0x0B..0x0D`): all three bytes must be `0x00`.
- LE16 `hdr_checksum` (`0x0E..0x0F`): exact 16-bit additive sum of bytes `0x00..0x0D` mod `65536`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- ELF size: `14794` bytes
- Deterministic 2x build SHA-256 parity: `12e2a5f31d2238f9fef136abf626ab1800d4bf30ad283b05195b22959b96b526`
- 2-run output SHA-256 parity (`env -i PATH=""`): `e3f41cc12402bd97c7c24a98db5bd3d4e9c626e29cb2fc7c6bc363ba11cf7c62`
- Self-test vectors: `48/48 PASS` (`magic_tag=0x474D5421` `"GMT!"`)

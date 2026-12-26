# dmk-trs80-disk-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for TRS-80 `.dmk` floppy disk image 16-byte headers and track geometry.

## Scope & Validation Rules
- 16-byte header length check (`0x00..0x0F`).
- `write_protect` byte allowlist: `{0x00, 0xFF}`.
- `num_tracks`: `1..80`.
- LE16 `track_len`: `128..16384` (`0x4000`, covers 128-byte IDAM pointer table).
- `flags` byte: allowed mask `0xD0` (single-sided `0x10`, single-density `0x40`, ignore-density `0x80`); reserved bits `0x2F` must be zero.
- Reserved bytes `0x05..0x0B` must all be zero.
- Real-disk magic `0x0C..0x0F`: `0x00000000` (virtual) or `0x12345678` LE32 (`78 56 34 12`).
- Exact file-size bound: `16 + num_tracks * sides * track_len == declared_len` (overflow-safe, max `2,621,456`).

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Deterministic 2x build parity: `efa3b7a668d508fa6225519951592291011403d07699dd3bb939220447d646ab`
- Self-test vectors: `44/44 PASS`
- ELF size: `10138` bytes

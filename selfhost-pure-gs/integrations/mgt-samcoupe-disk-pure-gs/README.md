# mgt-samcoupe-disk-pure-gs

Standalone deterministic Pure-GS zero-libc static ELF64 validator for SAM Coupé / ZX Spectrum +D `.mgt` 800 KB floppy disk geometry and 256-byte directory entries.

## Checks
- Geometry validation:
  - Full mode (`mode=1`): exact `819200` bytes (`80 * 2 * 10 * 512`).
  - Compact directory slice mode (`mode=0`): `buf_len >= 256` and multiple of `256`.
- `entry_count` in `1..16` and `entry_count * 256 <= buf_len`.
- Flat `iterate(...)` walk over 256-byte directory entries (erased `status_type == 0` skipped):
  - `status_type` in `1..15`.
  - 10-byte printable ASCII filename (`0x01..0x0A`, `0x20..0x7E`).
  - BE16 `sector_count <= 1560` (`0x0B..0x0C`).
  - `first_track & 0x7F` in `0..79` (`0x0D`, bit 7 side flag).
  - `first_sector` in `1..10` (`0x0E`).

## ABI
- Input: `struct.pack("<Q4096i", 4096, *words)` (`word[0]=op`, `word[1]=buf_len`, `word[2]=mode`, `word[3]=entry_count`, `word[64..]=bytes`, `op=99` built-in self-test).
- Output: 4096 LE `i32` words (`MAGIC=1296519473`, `OK`, `ERR`, `VAL`, `ECNT/TOTAL`).
- Built-in self-test: `44/44 PASS` under `env -i PATH=""`.

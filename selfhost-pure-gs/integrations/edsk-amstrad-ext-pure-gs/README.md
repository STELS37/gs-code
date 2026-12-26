# edsk-amstrad-ext-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for Amstrad CPC Extended `.dsk` 256-byte headers and per-track size tables.

## Scope & Validation Rules
- 256-byte header length check (`0x00..0xFF`).
- Exact 34-byte signature: `EXTENDED CPC DSK File\r\nDisk-Info\r\n`.
- 14-byte creator name (`0x22..0x2F`): printable ASCII (`0x20..0x7E`) or NUL (`0x00`).
- `num_tracks`: `1..84`; `num_sides`: `1..2`.
- Unused LE16 at `0x32..0x33` must be `0x0000`.
- Flat iterative walk of track-size table (`0x34..0x34 + num_tracks * num_sides - 1`, max 168 entries), enforcing `256 + sum(sz_msb * 256) <= declared_len` (overflow-safe).

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Deterministic 2x build parity: `bf54ea22683807c520d8e41e3a4c88ec867a6a30d3506780ab9ff982becfff57`
- Self-test vectors: `44/44 PASS`
- ELF size: `12586` bytes

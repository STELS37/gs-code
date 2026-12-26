# dsd-acorn-dfs-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for Acorn BBC Micro `.dsd` double-sided interleaved 80-track DFS disc image catalogues.

## Validation Rules
- `buf_len >= 3072` (interleaved track 0: side 0 at `0x000..0x1FF`, side 1 at `0xA00..0xBFF`)
- For each side:
  - 12-byte disc title split across `0x000..0x007` and `0x100..0x103`: printable ASCII/space (`32..126`)
  - `last_entry_offset` (`0x105`): divisible by 8 and `<= 248` (`0..31` entries)
  - `boot_opt`: `(byte[0x106] >> 4) & 3` (in `0..3`)
  - `total_sectors`: `((byte[0x106] & 3) << 8) | byte[0x107]` in `1..800`
  - Flat iterative walk of file entries (`0..30`):
    - 7-byte filename: printable ASCII/space (`32..126`)
    - 1-byte directory (low 7 bits, ignoring locked bit 7): printable ASCII/space (`32..126`)
    - `start_sector <= total_sectors`

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dsd-acorn-dfs-pure-gs/dsd_acorn_dfs_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dsd-acorn-dfs-pure-gs/dsd_acorn_dfs_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `dsd_acorn_dfs_pure_gs_gate.gs` — Pure-GS S1 linear-`s:ints` source (44/44 self-test vectors)
- `dsd_acorn_dfs_pure_gs_gate.elf` — static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — SHA-256 verification manifest

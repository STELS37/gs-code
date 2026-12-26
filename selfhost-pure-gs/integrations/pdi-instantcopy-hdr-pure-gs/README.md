# pdi-instantcopy-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 parser and security validator for Pinnacle InstantCopy `.pdi` disc image headers and descriptor framing.

## Validated Layout (40-byte header)
- Bytes `0..15`: exact ASCII signature `"PDI-IMAGE-HDR\x00\x00\x00"`
- Bytes `16..19`: LE32 `version` in `1..3` (no bit-31)
- Bytes `20..23`: LE32 `num_sessions` in `1..9` (no bit-31)
- Bytes `24..27`: LE32 `num_tracks` in `1..99`, `num_tracks >= num_sessions` (no bit-31)
- Bytes `28..31`: LE32 `sector_size` in `{2048, 2336, 2352, 2448}` (no bit-31)
- Bytes `32..35`: LE32 `total_sectors >= 1` (no bit-31)
- Bytes `36..39`: LE32 `data_offset >= 16`, `data_offset <= buf_len` (no bit-31)

## Self-Test Gate
- Binary: `pdi_instantcopy_hdr_pure_gs_gate.elf` (` B`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- Vectors: `44/44 PASS` — `(1, 44, 44, 0, 16, 14, 14, 0x50444931)`
  - Group A (16): framing, truncation, ASCII signature & trailing zero padding
  - Group B (14): version, sessions, tracks, `num_tracks >= num_sessions`, sector size, bit-31 guards
  - Group C (14): `total_sectors`, `data_offset` bounds, bit-31 overflow, edge cases
- 2-run SHA-256 parity (`env -i PATH=""`): ``

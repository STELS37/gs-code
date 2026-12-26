# dsk-oric-disk-pure-gs

Standalone pure-GS zero-libc static ELF64 parser and security validator for Oric `.dsk` (`MFM_DISK` / `ORICDISK`) 256-byte floppy disk image headers.

## Validated Layout (256-byte header)
- Bytes `0..7`: exact ASCII magic `"MFM_DISK"` or `"ORICDISK"`
- Bytes `8..11`: LE32 `num_sides` in `{1, 2}` (no bit-31)
- Bytes `12..15`: LE32 `num_tracks` in `1..84` (no bit-31)
- Bytes `16..19`: LE32 `geometry_type` in `0..2` (no bit-31)
- Bytes `20..255`: reserved zero region (all bytes `0`)
- Optional full-file check for `MFM_DISK`: `256 + num_sides * num_tracks * 6400 <= buf_len`

## Self-Test Gate
- Binary: `dsk_oric_disk_pure_gs_gate.elf` (` B`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- Vectors: `44/44 PASS` — `(1, 44, 44, 0, 16, 14, 14, 0x4F524931)`
  - Group A (16): framing, truncation, `MFM_DISK`/`ORICDISK` magic validation
  - Group B (14): `num_sides`, `num_tracks`, `geometry_type`, bit-31 guards
  - Group C (14): reserved zero region (`0x14..0xFF`), optional `MFM_DISK` full-file size checks
- 2-run SHA-256 parity (`env -i PATH=""`): ``

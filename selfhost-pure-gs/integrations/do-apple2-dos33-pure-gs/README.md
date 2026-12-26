# do-apple2-dos33-pure-gs

Standalone pure-GS zero-libc static ELF64 parser and security validator for Apple II DOS 3.3 `.do`/`.dsk` 256-byte VTOC (track 17, sector 0) headers.

## Validated Layout (256-byte VTOC sector)
- `0x00`: `unused0 == 0`
- `0x01..0x02`: `first_cat_track` (`1..tracks_per_disk-1`), `first_cat_sector` (`0..sectors_per_track-1`)
- `0x03`: `dos_version` (`1..3`)
- `0x06`: `volume_num` (`1..254`)
- `0x27`: `max_ts_pairs == 122`
- `0x30..0x31`: `last_alloc_track < tracks_per_disk`, `alloc_direction` in `{1, 255}`
- `0x34..0x35`: `tracks_per_disk` (`35..50`), `sectors_per_track` in `{13, 16}`
- `0x36..0x37`: LE16 `bytes_per_sector == 256`

## Self-Test Gate
- Binary: `do_apple2_dos33_pure_gs_gate.elf` (` B`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- Vectors: `44/44 PASS` — `(1, 44, 44, 0, 16, 14, 14, 0x444F3333)`
  - Group A (16): framing, `unused0`, `tracks_per_disk`, `sectors_per_track`, `bytes_per_sector`
  - Group B (14): catalog pointers, `dos_version`, `volume_num`
  - Group C (14): `max_ts_pairs`, `alloc_direction`, `last_alloc_track`, edge cases
- 2-run SHA-256 parity (`env -i PATH=""`): ``

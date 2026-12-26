# dsk-msx-bpb-pure-gs

Standalone pure-GS zero-libc static ELF64 parser and security validator for MSX-DOS `.dsk` (360 KB / 720 KB) FAT12 512-byte boot sectors and BPB geometry.

## Validated Layout (512-byte boot sector)
- `0x00`: boot jump byte (`0xEB` or `0xE9`)
- `0x03..0x0A`: 8-byte printable ASCII OEM/system name
- `0x0B..0x1B`: `bytes_per_sector == 512`, `sectors_per_cluster` in `{1, 2}`, `reserved_sectors == 1`, `num_fats == 2`, `root_entries` (multiple of 16 in `16..224`), `total_sectors` in `{720, 1440}`, `media_desc` in `{0xF8, 0xF9}`, `sectors_per_fat` in `{2, 3}`, `sectors_per_track == 9`, `num_heads` in `{1, 2}`
- Geometry consistency: `total_sectors == 80 * num_heads * 9`

## Self-Test Gate
- Binary: `dsk_msx_bpb_pure_gs_gate.elf` (` B`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- Vectors: `44/44 PASS` — `(1, 44, 44, 0, 16, 14, 14, 0x4D535831)`
  - Group A (16): framing, jump byte, OEM name, `bytes_per_sector`, `sectors_per_cluster`
  - Group B (14): `reserved_sectors`, `num_fats`, `root_entries`, `total_sectors`, `media_desc`
  - Group C (14): `sectors_per_fat`, `sectors_per_track`, `num_heads`, geometry mismatch, edge cases
- 2-run SHA-256 parity (`env -i PATH=""`): ``

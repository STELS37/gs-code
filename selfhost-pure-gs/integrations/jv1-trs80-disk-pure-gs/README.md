# jv1-trs80-disk-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for **TRS-80 `.jv1`** raw single-density disk image geometry and **32-byte TRSDOS directory entries**.

## Validation Rules

### Geometry
- `sector_size == 256`, `sectors_per_track == 10`, `track_size == 2560`.
- Full mode (`full_mode == 1`): `buf_len >= 2560` (err `1`), `buf_len % 2560 == 0` (err `2`), `track_count = buf_len / 2560` in `35..80` (err `3`).
- Compact directory-sector slice mode (`full_mode == 0`): `buf_len >= 256` (err `1`).

### Directory Entries (`8` × `32` bytes in `s[0..255]`)
- `attr == 0`: unused entry, skipped.
- `attr != 0`:
  - `attr` in `1..127` (high bit clear, err `4`).
  - `eof_offset` (`+3`) in `0..255` (err `5`).
  - `granule_count` (`+4`) in `0..80` (err `6`).
  - `filename` (`+5..+12`) and `extension` (`+13..+15`): printable ASCII `0x20..0x7E`, no control bytes (err `7`).

## Self-Test Layout

- `44` embedded deterministic test vectors (`22` Group A positive/boundary cases, `22` Group B rejection cases).
- Summary at `s[16000..16006]`: `overall_ok`, `passed`, `total`, `first_fail`, `group_a_passed`, `group_b_ok`, `magic` (`0x4A5631` = `4871729` `"JV1"`).
- Per-test flags at `s[4096..4139]`.

## Build

```sh
gs_driver_p3.elf --det-compile jv1_trs80_disk_pure_gs_gate.gs jv1_trs80_disk_pure_gs_gate.elf --geo 16384,0,0 --region-result
```

# g64-c64-disk-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for **Commodore 64 `.g64` (`GCR-1541`)** floppy disk image headers and track/speed-zone offset tables.

## Validation Rules

| Offset / Field | Rule | Error |
| --- | --- | --- |
| `buf_len` | `>= 12` | `1` (truncated header) |
| `0x00..0x07` | Exact 8-byte ASCII `"GCR-1541"` | `2` (bad magic) |
| `0x08` (`version`) | `== 0` | `3` (bad version) |
| `0x09` (`num_tracks`) | `1..84` (even or odd) | `4` (invalid track count) |
| `0x0A..0x0B` (`max_track_size`) | LE16 in `128..16384` | `5` (invalid max track size) |
| `buf_len` | `>= 12 + num_tracks * 8` | `6` (truncated offset/speed-zone table) |
| `track_offset[i]` (LE32) | MSB `b3 < 128` (no bit-31 overflow) | `7` |
| `track_offset[i]` (LE32) | `0` (absent) or `[min_off, buf_len - 1]` | `8` (OOB track offset) |
| `speed_zone[i]` (LE32) | MSB `b3 < 128` (no bit-31 overflow) | `9` |
| `speed_zone[i]` (LE32) | `0..3` (constant) or `[min_off, buf_len - 1]` | `10` (invalid speed zone) |

## Self-Test Layout

- `44` embedded deterministic test vectors (`22` Group A positive/boundary cases, `22` Group B rejection cases).
- Summary at `s[16000..16006]`: `overall_ok`, `passed`, `total`, `first_fail`, `group_a_passed`, `group_b_ok`, `magic` (`0x473634` = `4666932` `"G64"`).
- Per-test flags at `s[4096..4139]`.

## Build

```sh
gs_driver_p3.elf --det-compile g64_c64_disk_pure_gs_gate.gs g64_c64_disk_pure_gs_gate.elf --geo 16384,0,0 --region-result
```

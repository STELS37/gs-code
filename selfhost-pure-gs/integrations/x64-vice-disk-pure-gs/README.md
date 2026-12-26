# x64-vice-disk-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for the **VICE `.x64` extended Commodore disk image 64-byte header**.

## Validation Rules (`0x00..0x3F`)

| Offset | Field | Rule | Error |
| --- | --- | --- | --- |
| — | `buf_len` | `>= 64` | `1` (truncated) |
| `0x00..0x03` | `magic` | Exact `0x43 0x15 0x41 0x64` (`"C\x15Ad"`) | `2` (bad magic) |
| `0x04` | `major_ver` | `1..2` | `3` |
| `0x05` | `minor_ver` | `0..9` | `4` |
| `0x06` | `device_type` | `0..8` (1541, 1542, 1571, 1581, 2040, 4040, 8050, 8250, 1551) | `5` |
| `0x07` | `max_tracks` | `1..84` | `6` |
| `0x08` | `max_sides` | `1..2` | `7` |
| `0x09` | `err_flag` | `0..1` | `8` |
| `0x0A..0x0F`, `0x30..0x3F` | `reserved` / tail | All `0` | `9` |
| `0x10..0x2F` | `description` | Printable ASCII (`0x20..0x7E`) or NUL (`0x00`) | `10` |

## Self-Test Layout

- `44` embedded deterministic test vectors (`22` Group A positive/boundary cases, `22` Group B rejection cases).
- Summary at `s[16000..16006]`: `overall_ok`, `passed`, `total`, `first_fail`, `group_a_passed`, `group_b_ok`, `magic` (`0x583634` = `5781044` `"X64"`).
- Per-test flags at `s[4096..4139]`.

## Build

```sh
gs_driver_p3.elf --det-compile x64_vice_disk_pure_gs_gate.gs x64_vice_disk_pure_gs_gate.elf --geo 16384,0,0 --region-result
```

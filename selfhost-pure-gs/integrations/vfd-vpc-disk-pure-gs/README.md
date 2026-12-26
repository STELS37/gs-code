# vfd-vpc-disk-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for **PC-AT / Virtual Floppy (`.vfd`/`.flp`) 512-byte FAT12 BPB boot sectors** and standard floppy geometry.

## Validation Rules (`0x000..0x1FF`)

| Offset | Field | Rule | Error |
| --- | --- | --- | --- |
| — | `buf_len` | `>= 512` | `1` (truncated) |
| `0x00..0x02` | `jump` | `0xEB xx 0x90` or `0xE9 xx xx` | `2` |
| `0x03..0x0A` | `oem_name` | Printable ASCII (`0x20..0x7E`) | `3` |
| `0x0B..0x0C` | `bytes_per_sector` | LE16 `== 512` | `4` |
| `0x0D` | `sectors_per_cluster` | Power of 2 in `{1, 2, 4, 8}` | `5` |
| `0x0E..0x0F` | `reserved_sectors` | LE16 `>= 1` | `6` |
| `0x10` | `num_fats` | `{1, 2}` | `7` |
| `0x11..0x12` | `root_entries` | LE16 in `16..512`, multiple of `16` | `8` |
| `0x13..0x14` | `total_sectors` | `{320, 360, 640, 720, 1280, 1440, 2400, 2880, 5760}` | `9` |
| `0x15` | `media_desc` | `{0xF0, 0xF8, 0xF9, 0xFC, 0xFD, 0xFE, 0xFF}` | `10` |
| `0x16..0x17` | `sectors_per_fat` | LE16 `>= 1` | `11` |
| `0x18..0x19` | `sectors_per_track` | LE16 in `1..36` | `12` |
| `0x1A..0x1B` | `num_heads` | LE16 in `{1, 2}` | `13` |
| `0x1FE..0x1FF` | `boot_sig` | Exact `0x55 0xAA` | `14` |

## Self-Test Layout

- `44` embedded deterministic test vectors (`22` Group A positive/boundary cases, `22` Group B rejection cases).
- Summary at `s[16000..16006]`: `overall_ok`, `passed`, `total`, `first_fail`, `group_a_passed`, `group_b_ok`, `magic` (`0x564644` = `5654084` `"VFD"`).
- Per-test flags at `s[4096..4139]`.

## Build

```sh
gs_driver_p3.elf --det-compile vfd_vpc_disk_pure_gs_gate.gs vfd_vpc_disk_pure_gs_gate.elf --geo 16384,0,0 --region-result
```

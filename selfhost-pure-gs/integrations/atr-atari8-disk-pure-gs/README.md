# atr-atari8-disk-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for the **Atari 8-bit `.atr` 16-byte disk image header**.

## Validation Rules (`0x00..0x0F`)

| Offset | Field | Rule | Error |
| --- | --- | --- | --- |
| — | `buf_len` | `buf_len >= 16` | `1` (truncated) |
| `0x00..0x01` | `magic` | Exact LE16 `0x0296` (`0x96`, `0x02`) | `2` (bad magic) |
| `0x04..0x05` | `sector_size` | LE16 in `{128, 256, 512}` | `3` (invalid sector size) |
| `0x02..0x03`, `0x06` | `paragraphs` | 24-bit `p_lo + p_hi * 65536 >= 1` (max `16,777,215`, overflow-free) | `4` (zero paragraphs) |
| `0x07..0x0E` | `unused` | All 8 bytes `== 0` when `strict_mode == 1` | `5` (non-zero unused) |
| `0x0F` | `flags` | Reserved upper bits `== 0` (`flags` in `0..3`) | `6` (reserved flags set) |
| — | `exact_size` | `16 + paragraphs * 16 == buf_len` when `exact_mode == 1` | `7` (size mismatch) |

## Self-Test Layout

- `44` embedded deterministic test vectors (`22` positive/boundary/mode cases in Group A, `22` rejection cases in Group B).
- Result slots in region `s[16000..16006]`: `overall`, `passed`, `total`, `first_fail`, `a_pass`, `b_ok`, `magic` (`0x415452` = `4281426`).
- Zero external dependencies (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic build via `gs_driver_p3.elf --det-compile`.

## Build

```sh
gs_driver_p3.elf --det-compile atr_atari8_disk_pure_gs_gate.gs atr_atari8_disk_pure_gs_gate.elf --geo 16384,0,0 --region-result
```

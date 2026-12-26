# psx-ar-max-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for **PlayStation 2 Action Replay MAX `.max` (`"Ps2PowerSave"`) container headers & bounds**.

## Header Layout (`0x00..0x5B`)

Covers the 84-byte base header (`0x00..0x53`) plus trailing LE32 `num_files` (`0x54..0x57`) and `decompressed_size` (`0x58..0x5B`):

| Offset | Field | Validation |
|---|---|---|
| `0x00..0x0B` | `magic` | Exact ASCII `"Ps2PowerSave"` |
| `0x0C..0x0F` | `crc32` (LE32) | Parsed |
| `0x10..0x2F` | `dir_name` | 32-byte NUL-padded printable ASCII, non-empty, rejects `/`, `\`, `..` |
| `0x30..0x4F` | `icon_sys_name` | 32-byte NUL-padded printable ASCII, non-empty |
| `0x50..0x53` | `compressed_size` (LE32) | `>= 1`, `<= buf_len`, no bit-31 overflow |
| `0x54..0x57` | `num_files` (LE32) | `1..256`, no bit-31 overflow |
| `0x58..0x5B` | `decompressed_size` (LE32) | `>= compressed_size`, no bit-31 overflow |

## Error Codes (`s[1024]`)

- `0`: OK
- `1`: Truncated header (`buf_len < 92`)
- `2`: Bad `"Ps2PowerSave"` magic
- `3`: Invalid `dir_name`
- `4`: Path traversal in `dir_name` (`/`, `\`, `..`)
- `5`: Invalid `icon_sys_name`
- `6`: Invalid `compressed_size`
- `7`: Invalid `num_files`
- `8`: Invalid `decompressed_size`

## Summary Slots (`--geo 16384,0,0 --region-result`)

- `s[16000]`: `overall_ok` (`1` = PASS)
- `s[16001]`: `passed` (`44`)
- `s[16002]`: `total` (`44`)
- `s[16003]`: `first_fail` (`0` = none)
- `s[16004]`: `group_a_passed` (`22`)
- `s[16005]`: `group_b_ok` (`1`)
- `s[16006]`: `magic` (`0x505332` = `5264178`)

## Build & Verify

```sh
../../bin/gs_driver_p3.elf --det-compile psx_ar_max_pure_gs_gate.gs psx_ar_max_pure_gs_gate.elf --geo 16384,0,0 --region-result
```

44 self-test vectors (22 Group A positive/boundary + 22 Group B negative). Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic 2x SHA-256 build & runtime parity under `env -i PATH=""`.

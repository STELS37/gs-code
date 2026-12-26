# c64-geos-cvt-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for **Commodore 64 GEOS `.cvt` Convert container 254-byte directory headers**.

## Header Layout (`0x00..0xFD`)

| Offset | Field | Validation |
|---|---|---|
| `0x00` | `file_type` | In `{0x81, 0x82, 0x83}` (`SEQ`, `PRG`, `USR`) |
| `0x03..0x12` | `PETSCII filename` | 16 bytes, non-empty, contiguously padded with `0xA0` |
| `0x16` | `geos_file_type` | Parsed GEOS file type byte |
| `0x17` | `file_structure` | In `{0x00, 0x01}` (`SEQUENTIAL`, `VLIR`) |
| `0x1E..0x34` | `signature` | `"PRG formatted GEOS file"` or `"SEQ formatted GEOS file"` |
| `0x35..0x38` | `version` | `"V1.0"` |

## Error Codes (`s[1024]`)

- `0`: OK
- `1`: Truncated header (`buf_len < 254`)
- `2`: Invalid `file_type`
- `3`: Empty PETSCII filename
- `4`: Non-contiguous `0xA0` padding in filename
- `5`: Invalid `file_structure`
- `6`: Invalid GEOS format signature
- `7`: Invalid version (not `"V1.0"`)

## Summary Slots (`--geo 16384,0,0 --region-result`)

- `s[16000]`: `overall_ok` (`1` = PASS)
- `s[16001]`: `passed` (`44`)
- `s[16002]`: `total` (`44`)
- `s[16003]`: `first_fail` (`0` = none)
- `s[16004]`: `group_a_passed` (`22`)
- `s[16005]`: `group_b_ok` (`1`)
- `s[16006]`: `magic` (`0x435654` = `4413012`)

## Build & Verify

```sh
../../bin/gs_driver_p3.elf --det-compile c64_geos_cvt_pure_gs_gate.gs c64_geos_cvt_pure_gs_gate.elf --geo 16384,0,0 --region-result
```

44 self-test vectors (22 Group A positive/boundary + 22 Group B negative). Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic 2x SHA-256 build & runtime parity under `env -i PATH=""`.

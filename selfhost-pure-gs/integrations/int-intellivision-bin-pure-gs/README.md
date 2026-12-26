# int-intellivision-bin-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for **Mattel Intellivision `.int`/`.bin` CP1610 ROM headers & memory-map descriptors**.

## Header Layout (Base `0x5000`, 16-bit big-endian decles)

| Offset | Field | Validation |
|---|---|---|
| `0x00..0x01` | `mob_picture_base` | `0x5000..0xFFFF` |
| `0x02..0x03` | `process_table` | `0x5000..0xFFFF` |
| `0x04..0x05` | `program_start_addr` | `0x5000..0xFFFF` |
| `0x06..0x07` | `bkgnd_gram_table` | `0x5000..0xFFFF` |
| `0x08..0x09` | `gram_gfx_table` | `0x5000..0xFFFF` |
| `0x0A..0x0B` | `status_dispatch` | `0x5000..0xFFFF` |
| `0x0C..0x0D` | `ecs_flag` | `0..3` |
| `0x0E..0x0F` | `title_ptr` | `0x5010..(0x5000 + buf_len - 1)` |

Additionally validates:
- Standard ROM sizes: `8192`, `16384`, `32768`, `49152`, `65536` bytes.
- Rejects truncated headers (`buf_len < 16`), all-zero headers, and all-`0xFF` headers.
- Flat printable ASCII title scan (`0x20..0x7E`, length `>= 1`, NUL-terminated within 64 bytes and `buf_len`).

## Error Codes (`s[1024]`)

- `0`: OK
- `1`: Truncated header (`buf_len < 16`)
- `2`: Invalid ROM size
- `3`: All-zero header
- `4`: All-`0xFF` header
- `5`: `mob_picture_base` out of CP1610 range
- `6`: `process_table` out of CP1610 range
- `7`: `program_start_addr` out of CP1610 range
- `8`: `bkgnd_gram_table` out of CP1610 range
- `9`: `gram_gfx_table` out of CP1610 range
- `10`: `status_dispatch` out of CP1610 range
- `11`: Invalid `ecs_flag` (`> 3`)
- `12`: `title_ptr` out of range
- `13`: Empty title
- `14`: Non-printable ASCII byte in title
- `15`: Unterminated title

## Summary Slots (`--geo 16384,0,0 --region-result`)

- `s[16000]`: `overall_ok` (`1` = PASS)
- `s[16001]`: `passed` (`44`)
- `s[16002]`: `total` (`44`)
- `s[16003]`: `first_fail` (`0` = none)
- `s[16004]`: `group_a_passed` (`22`)
- `s[16005]`: `group_b_ok` (`1`)
- `s[16006]`: `magic` (`0x494E54` = `4804180`)

## Build & Verify

```sh
../../bin/gs_driver_p3.elf --det-compile int_intellivision_bin_pure_gs_gate.gs int_intellivision_bin_pure_gs_gate.elf --geo 16384,0,0 --region-result
```

44 self-test vectors (22 Group A positive/boundary + 22 Group B negative). Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic 2x SHA-256 build & runtime parity under `env -i PATH=""`.

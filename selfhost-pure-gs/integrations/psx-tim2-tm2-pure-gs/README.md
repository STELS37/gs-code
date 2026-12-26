# psx-tim2-tm2-pure-gs

Standalone deterministic Pure-GS zero-libc validator for PlayStation 2 **TIM2** (`.tm2`) texture container headers (`16`-byte file header + flat iterative walk of `picture_count` `48`-byte picture headers).

## Validation Scope

- **File header (`0x00..0x0F`, 16 bytes):**
  - Exact 4-byte ASCII magic `"TIM2"` (`0x54 0x49 0x4D 0x32`).
  - `format_ver == 4`.
  - `format_id` in `{0 (16-byte align), 1 (128-byte align)}`.
  - LE16 `picture_count` in `1..16`.
  - Zeroed reserved bytes (`0x08..0x0F`).
- **Per-picture headers (48 bytes each, flat iterative walk):**
  - LE32 `total_size > 0` with MSB `< 128` (no bit-31 signed `i32` overflow).
  - LE32 `clut_size` and `image_size` with MSB `< 128`.
  - LE16 `header_size >= 48`.
  - `pict_format == 0`.
  - `mipmap_textures >= 1`.
  - `image_type` in `1..5`.
  - LE16 `image_width` and `image_height` in `1..4096`.
  - Overflow-safe bounds: `header_size <= total_size`, `image_size <= total_size - header_size`, `clut_size <= total_size - header_size - image_size`.

## Error Codes

| Code | Meaning |
| --- | --- |
| `0` | Valid PlayStation 2 `TIM2` container headers |
| `1` | Truncated file or picture header |
| `2` | Bad magic (expected `"TIM2"`) |
| `3` | Bad `format_ver` (expected `4`) |
| `4` | Bad `format_id` (expected `0` or `1`) |
| `5` | Invalid `picture_count` (expected `1..16`) |
| `6` | Non-zero reserved byte in `0x08..0x0F` |
| `7` | Invalid picture header field or bit-31 MSB overflow |
| `8` | Picture size bounds overflow (`header_size + image_size + clut_size > total_size`) |

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  psx_tim2_tm2_pure_gs_gate.gs psx_tim2_tm2_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 0755 psx_tim2_tm2_pure_gs_gate.elf
sha256sum -c SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`<8i` summary at word index `7936..7943`, per-test flags at `7944..7987`).

Expected summary: `total=44, pass=44, fail=0`, `magic_tag=0x54494D32` (`1414090034`).

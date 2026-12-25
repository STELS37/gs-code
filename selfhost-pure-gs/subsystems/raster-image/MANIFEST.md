# Subsystem: `raster-image` (Gap Matrix Block #13)

Standalone zero-libc x86-64 ELF64 binaries covering all 4 WASM entrypoints of `src/generated/native-raster-image.mjs` (`20,777 B`, `semanticHash=113d7fcff6652438c3eb3f49ce786750604c223788944f77e39bbb6df9997143`), built from `src/selfhost/raster-pixels.gs` (`8,266 B`) + `src/stdlib/raster-image.gs` (`8,894 B`) via `selfhost-pure-gs/bin/gs_launcher_p2.elf` (`env -i PATH=""`).

## Binaries (`native-linux-regions-v1` wire ABI)

| Binary | Entrypoint | Ordinal | Regions | Scalars | Geo | Size (B) | SHA-256 |
|---|---|---:|---:|---:|---|---:|---|
| `bin/image_transform_values.elf` | `image_transform_values` | 58 | 2 | 11 | `512,512,0` | 28,317 | `ceeedd32cd176f95f24ccd68fde0f3303b27027b96ba82b7af9182d5add289d8` |
| `bin/image_transform.elf` | `image_transform` | 59 | 3 | 0 | `512,512,16` | 29,868 | `af18cc407d0712582c1987c5099f106fad5c862bef43d425b249720424f5b8a3` |
| `bin/image_resize.elf` | `image_resize` | 60 | 2 | 6 | `512,512,0` | 28,325 | `f37a3cbb46f87e46261ac3db77b3c8dd4d6346acec97f429da2496a1ae30e245` |
| `bin/image_composite.elf` | `image_composite` | 65 | 3 | 7 | `512,512,512` | 12,361 | `32c17dbb49f5bab885a9b51569ac5bde8d356bcdfdb41aadf26f77bd835d4720` |

Total: **4 ELFs, 98,871 B**. All verified `INTERP=0 DYN_SEC=0 NEEDED=0`, `DET=true`, `SHA256SUMS 4/4 OK`.

## Subsystem-Local `i32` Wrap Note (`image_composite.elf`)

Unmodified `image_composite` triggers `record-emitter.gs` `ints_set` signed-32-bit range trap (`rc=3`) whenever output pixel alpha is `>= 0x80` (unsigned `u32 >= 2^31`). `image_composite.elf` is built from the concatenated bundle with a single subsystem-local signed-`i32` wrap on `ints_set(s, 32+index, value>2147483647 ? value-4294967296 : value)` (zero edits to `src/selfhost/*.gs` or `src/stdlib/*.gs`), preserving bit-exact `u32` RGBA representation for the full `0x00..0xff` alpha and `0..255` opacity range.

## Verification Summary

- Differential WASM parity (`src/generated/native-raster-image.mjs`): `image_transform_values` (crop+bilinear), `image_transform` (orientation=6), `image_resize` (nearest + bilinear/rot6), `image_composite` (alpha source-over) — **bit-exact**
- Full-range RGBA `image_composite.elf` checks: `a80_op255_b0` (`0x80000000`), `aff_op255_b0` (`0xff112233`), `aff_op128_bff` (`0xff7f7f7f`), `a70_op255_b70` (`0xaf47698b`) — all `rc=0`
- Invalid orientation guard: `image_resize` (`orientation=9`) -> `status=4`
- Negative wire checks (`image_composite.elf`): `empty` (`rc=2`), `short_hdr` (`rc=2`), `trunc_payload` (`rc=2`), `neg_len_huge` (`rc=3`)
- `ALL_PASS=10`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

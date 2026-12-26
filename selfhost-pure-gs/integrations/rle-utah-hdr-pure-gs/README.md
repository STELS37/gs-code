# rle-utah-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for the **Utah Raster Toolkit RLE (`.rle`) image header** (15-byte+ little-endian).

## Verified Layout & Security Rules
- Minimum length: `buf_len >= 15`
- `magic` (`0..1`, LE16): `0xCC52` (`0x52 0xCC`)
- `xpos`/`ypos` (`2..5`, LE16)
- `xsize`/`ysize` (`6..9`, LE16): `1..16384` (anti-bomb cap)
- `flags` (`10`): defined low bits `0x0F` allowed (`0x08` = `H_COMMENT`), reserved high bits `0xF0` rejected
- `ncolors` (`11`): `1..4`
- `pixelbits` (`12`): `== 8`
- `ncmap` (`13`): `0..4`
- `cmaplen` (`14`): `0..8`; colormap size `(2^cmaplen) * ncmap * 2` must fit in `buf_len`
- Optional comment block (`flags & 0x08`): LE16 `cmt_len <= 256` at `15 + cmap_bytes`, even-padded (`cmt_len + (cmt_len & 1)`) within `buf_len`, printable ASCII (`0x20..0x7E`) or NUL (`0x00`)

## Build & Run
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/rle-utah-hdr-pure-gs/rle_utah_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rle-utah-hdr-pure-gs/rle_utah_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Run under `env -i PATH=""` with the 8-byte `--region-result` header (`LE32 16384`, `LE32 0`) + 65536 zero bytes.
- Summary words at `s[16000..16006]`: `overall_ok`, `passed (42)`, `total (42)`, `first_fail (0)`, `a_passed (21)`, `b_ok (1)`, `magic (0x524C4531 "RLE1")`.
- Per-check flags at `s[4096..4137]` (42 deterministic checks).

No modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`. Zero `.sh`/`.py`/`.mjs`/`.c` files added.

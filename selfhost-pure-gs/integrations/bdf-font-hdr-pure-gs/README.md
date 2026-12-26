# Adobe BDF 2.1 / 2.2 Bitmap Font Header Pure-GS Zero-Libc Guard

Autonomous deterministic Pure-GS zero-libc parser and security verifier for Adobe BDF 2.1/2.2 bitmap font headers and glyph block structure (`selfhost-pure-gs/integrations/bdf-font-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.
- **BDF framing**: line 1 strictly `"STARTFONT 2.1"` or `"STARTFONT 2.2"`, printable ASCII only (rejecting NUL and control bytes other than `\n`/`\r`), mandatory `FONT `, `SIZE pt xres yres`, `FONTBOUNDINGBOX w h xoff yoff`, `CHARS n`, and trailing `ENDFONT`.
- **Glyph & security guards**: `1 <= pt <= 512`, `1 <= xres/yres <= 2400`, `1 <= w/h <= 256`, `1 <= nchars <= 16`, exact count of `STARTCHAR`..`ENDCHAR` blocks `== nchars`, mandatory `ENCODING`/`BBX`/`BITMAP` inside each glyph block, rejecting duplicate `STARTFONT`, unclosed glyphs, missing `ENDFONT`, and trailing non-empty lines after `ENDFONT`.
- **Standalone deterministic ELF64**: `bdf_font_hdr_pure_gs_gate.elf` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bdf-font-hdr-pure-gs/bdf_font_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bdf-font-hdr-pure-gs/bdf_font_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

ABI: stdin `<Q` `8192` + `32768` zero bytes under `env -i PATH=""`; stdout `32768` bytes (`<8192i`).

## Files
- `bdf_font_hdr_pure_gs_gate.gs`
- `bdf_font_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`

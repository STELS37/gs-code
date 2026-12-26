# microsoft-msp-paint-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc validator for Microsoft Paint v1/v2 `.MSP` 32-byte headers (`DanM`/`LinS`), geometry, aspect ratios, XOR checksum, and v2 scanline-length table bounds (`BL-051`).

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, no bit-31 shifts, zero libc).
- Length bounds `32 <= buf_len <= 1073741824` (error `1`).
- Byte range guard `0..255` over header bytes `0x00..0x1F` (error `8`).
- Magic `DanM` (`0x44 0x61 0x6E 0x4D`, v1) or `LinS` (`0x4C 0x69 0x6E 0x53`, v2) (error `2`).
- LE16 `width` and `height` in `1..16384` (error `3`).
- LE16 `x_aspect`, `y_aspect`, `x_aspect_printer`, `y_aspect_printer`, `printer_width`, `printer_height` all `>= 1` (error `4`).
- Zeroed reserved bytes `0x14..0x17` (error `5`).
- LE16 header XOR checksum over words `0..12` matching word `13` at `0x1A..0x1B` (error `6`).
- For v2 (`LinS`): scanline-length table bounds `32 + height * 2 <= buf_len` (error `7`).
- Built-in self-test suite: `44/44` vectors (16 positive, 4 truncation/oversize, 4 bad magic, 4 bad dimensions, 6 bad aspect/printer, 3 nonzero reserved, 4 bad checksum, 3 v2 OOB scanline table).

## ABI (Region 0, 8192 i32 LE words)
- Input: `[0]=op` (`1` = verify, else selftest), `[1]=buf_len`, `[64..95]=header_bytes` (1 byte per i32 slot).
- Output (`[0..7]`): `(0x4D535021, ok, err, pass_or_ver, pass_or_ok, total, 32, 16)`.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/microsoft-msp-paint-hdr-pure-gs/microsoft_msp_paint_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/microsoft-msp-paint-hdr-pure-gs/microsoft_msp_paint_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
(cd selfhost-pure-gs/integrations/microsoft-msp-paint-hdr-pure-gs && sha256sum -c SHA256SUMS)
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  ./selfhost-pure-gs/integrations/microsoft-msp-paint-hdr-pure-gs/microsoft_msp_paint_hdr_pure_gs_gate.elf | \
  sha256sum
```

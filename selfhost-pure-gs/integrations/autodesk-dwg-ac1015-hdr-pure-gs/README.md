# autodesk-dwg-ac1015-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc validator for AutoCAD binary `.DWG` (`AC1014`/`AC1015`/`AC1018`/`AC1021`/`AC1024`/`AC1027`/`AC1032`) file headers, codepage, and R14/R2000 section-locator tables (`BL-051`).

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, no bit-31 shifts, zero libc).
- Length bounds: `25 <= buf_len <= 1073741824` for `AC1014`/`AC1015`, `>= 128` for `AC1018+` (error `1`).
- Byte range guard `0..255` over header bytes `0x00..0x18` (error `8`).
- Exact 6-byte ASCII version tag allowlist `{AC1014, AC1015, AC1018, AC1021, AC1024, AC1027, AC1032}` (error `2`).
- Five zeroed reserved bytes `0x06..0x0A` (error `3`).
- Safe LE32 `image_seeker` (`0x0D..0x10`) with bit-31 guard and `< buf_len` (error `4`).
- LE16 `codepage` (`0x11..0x12`) in `1..65001` (error `5`).
- For `AC1014`/`AC1015`: LE32 `section_count` (`0x15..0x18`) in `1..16` (error `6`), table bounds `25 + section_count * 9 <= buf_len`, and flat walk of 9-byte section locators (`rec_num`, LE32 `offset`, LE32 `size`) verifying `0..255` byte range, no bit-31 overflow, and `offset + size <= buf_len` (error `7`).
- Built-in self-test suite: `44/44` vectors (16 positive across all 7 versions + boundaries, 5 truncation/oversize, 4 bad version, 2 non-zero reserved, 3 bad `image_seeker`, 3 bad `codepage`, 4 bad `section_count`, 7 bad section table/locator).

## ABI (Region 0, 8192 i32 LE words)
- Input: `[0]=op` (`1` = verify, else selftest), `[1]=buf_len`, `[64..]=bytes` (1 byte per i32 slot).
- Output (`[0..7]`): `(0x44574721, ok, err, pass_or_ver, pass_or_ok, total, 25, 16)`.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/autodesk-dwg-ac1015-hdr-pure-gs/autodesk_dwg_ac1015_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/autodesk-dwg-ac1015-hdr-pure-gs/autodesk_dwg_ac1015_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
(cd selfhost-pure-gs/integrations/autodesk-dwg-ac1015-hdr-pure-gs && sha256sum -c SHA256SUMS)
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  ./selfhost-pure-gs/integrations/autodesk-dwg-ac1015-hdr-pure-gs/autodesk_dwg_ac1015_hdr_pure_gs_gate.elf | \
  sha256sum
```

# apple-macbinary-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc validator for Apple Macintosh MacBinary I/II/III 128-byte archive headers and CRC-16-CCITT/XMODEM checksums (`BL-051`).

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, no bit-31 shifts, zero libc).
- Length bounds `128 <= buf_len <= 1073741824` (error `1`).
- Byte range guard `0..255` for header bytes `0x00..0x7F` (error `8`).
- `old_version == 0x00` at offset `0x00` (error `2`).
- Zero markers `0x00` at offsets `0x4A` (`74`) and `0x52` (`82`) (error `3`).
- Filename length `1..63` at offset `0x01` and printable ASCII (`0x20..0x7E`) over `0x02..0x01+name_len` (error `4`).
- Printable ASCII 4-byte `file_type` (`0x41..0x44`) and 4-byte `creator` (`0x45..0x48`) (error `5`).
- Safe BE32 `data_fork_len` (`0x53..0x56`) and `rsrc_fork_len` (`0x57..0x5A`) with no bit-31 overflow and `128 + pad128(df) + pad128(rf) <= buf_len` (error `6`).
- Exact BE16 CRC-16-CCITT/XMODEM (`poly 0x1021`, init `0x0000`) over `0x00..0x7B` matching stored value at `0x7C..0x7D` (error `7`).
- Built-in self-test suite: `44/44` vectors (16 positive, 4 length, 2 version, 3 zero-marker, 5 filename, 4 type/creator, 6 fork-bounds/bit-31, 4 bad-CRC).

## ABI (Region 0, 8192 i32 LE words)
- Input: `[0]=op` (`1` = verify, else selftest), `[1]=buf_len`, `[64..191]=header_bytes` (1 byte per i32 slot).
- Output (`[0..7]`): `(0x4D41424E, ok, err, pass_or_crc, pass_or_ok, total, 128, 16)`.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/apple-macbinary-hdr-pure-gs/apple_macbinary_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/apple-macbinary-hdr-pure-gs/apple_macbinary_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
(cd selfhost-pure-gs/integrations/apple-macbinary-hdr-pure-gs && sha256sum -c SHA256SUMS)
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  ./selfhost-pure-gs/integrations/apple-macbinary-hdr-pure-gs/apple_macbinary_hdr_pure_gs_gate.elf | \
  sha256sum
```

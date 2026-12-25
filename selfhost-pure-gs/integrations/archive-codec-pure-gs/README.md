# Archive Codec Pure-GS Zero-Libc Gate

Standalone deterministic zero-libc ELF64 codec and archive security verifier in `selfhost-pure-gs/integrations/archive-codec-pure-gs/`.

## Build & Properties

- **Source:** `archive_codec_pure_gs_gate.gs`
- **Binary:** `archive_codec_pure_gs_gate.elf` (`39,690 B`, `sha256: 7774fbcb00f318bb2e0039f750daacbc15c21a95cc013762414e98581c5c5e24`)
- **Compiler:** `gs_driver_p3.elf --det-compile archive_codec_pure_gs_gate.gs archive_codec_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **Properties:** `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, pure `iterate(...)` (zero recursion), strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.
- **Anchors (read-only):** IEEE 802.3 CRC-32 polynomial `0xEDB88320` / KAT `0xCBF43926` matching `std/crc32_ieee.gs`.

## Implemented Scope

- **IEEE 802.3 CRC-32:** Reflected bitwise CRC-32 engine (`0xEDB88320`).
- **RFC 1951 DEFLATE:** Stored (`BTYPE=00`) and Fixed Huffman (`BTYPE=01`) encode/decode with LZ77 backreference decoding (length/distance tables per §3.2.5) and fail-closed rejection of `BTYPE=3`, `NLEN != ~LEN`, truncated streams, missing EOB, invalid Huffman/distance symbols, and output overflows.
- **RFC 1952 GZIP:** Header/trailer wrap & unwrap with exact CRC-32 and ISIZE verification.
- **PKZIP LFH / CDH & Guards:** Local File Header (`0x04034B50`) and Central Directory Header (`0x02014B50`) parser/cross-checker, zip-slip path guard (rejecting `../`, `/../`, leading `/` or `\`, drive letters, NUL bytes, empty names), and compression-ratio bomb / oversize guard (`MAX_UNCOMP=4096`, `MAX_RATIO=10`).

## Verification Matrix (28/28 PASS)

- **Checks 1–10 (CRC-32 & RFC 1951 DEFLATE):**
  1. `CRC32("123456789") == 0xCBF43926` (`-873187034`)
  2. `CRC32("") == 0x00000000`
  3. DEFLATE Stored roundtrip (16B ASCII sequence)
  4. DEFLATE Stored empty roundtrip (0B)
  5. DEFLATE Fixed Huffman literal roundtrip (`"hello world!"`)
  6. DEFLATE Fixed Huffman full-byte-range roundtrip (`0, 127, 128, 143, 144, 255`)
  7. DEFLATE Fixed Huffman LZ77 backref decode (`"ABABABAB"`)
  8. NEG: invalid DEFLATE block type `3` rejected (`err=3`)
  9. NEG: truncated DEFLATE stored header rejected (`err=1`)
  10. NEG: truncated DEFLATE fixed Huffman stream (missing EOB) rejected
- **Checks 11–18 (RFC 1952 GZIP):**
  11. GZIP wrap/unwrap roundtrip (stored, `"Pure-GS-Archive!"`)
  12. GZIP wrap/unwrap roundtrip (fixed Huffman, `"hello world!"`)
  13. GZIP empty payload roundtrip (0B)
  14. NEG: 1-bit flip in payload -> CRC32 mismatch (`err=6`)
  15. NEG: 1-bit flip in CRC32 trailer -> CRC32 mismatch (`err=6`)
  16. NEG: ISIZE mismatch (`err=7`)
  17. NEG: truncated GZIP trailer (`err=1`)
  18. NEG: bad GZIP magic byte (`err=2`)
- **Checks 19–28 (PKZIP LFH/CDH & Guards):**
  19. PKZIP LFH stored (`method=0`) valid parse + CRC32 + payload verify
  20. PKZIP LFH deflate (`method=8`) valid parse + inflate + CRC32 verify
  21. PKZIP CDH (`0x02014B50`) valid parse + cross-check vs LFH
  22. NEG: zip-slip `../etc` rejected (`path_err=5`)
  23. NEG: zip-slip `sub/../xa` rejected (`path_err=5`)
  24. NEG: absolute path `/etc` rejected (`path_err=3`)
  25. NEG: NUL byte in filename rejected (`path_err=2`)
  26. NEG: compression-ratio bomb (`comp=10, uncomp=1000`, 100x > 10x) rejected (`bomb_err=2`)
  27. NEG: oversize uncompressed limit (`uncomp=65536 > 4096`) rejected (`bomb_err=1`)
  28. NEG: DEFLATE stored `NLEN != ~LEN` mismatch rejected (`err=2`)

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`28`)
- `s[7938]` = `total` (`28`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `crc_deflate_ok` (`1`)
- `s[7941]` = `gzip_ok` (`1`)
- `s[7942]` = `zip_guard_ok` (`1`)
- `s[7943]` = `magic` (`1095909978` = `0x4152435A`)
- `s[7944..7971]` = per-check `PASS(1)/FAIL(0)` flags (`1..28`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8-byte `<II` header `(8192, 0)` + 32,768 zero bytes): `5455ff002c593c088cab18c6615bce91941fff7b2dff344e45d0b03e66ab15e4` (`32,768 B`).

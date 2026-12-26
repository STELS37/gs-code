# W3C WOFF 2.0 Font Format Header & Directory Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **W3C WOFF 2.0** font format headers and table directories under `selfhost-pure-gs/integrations/woff2-hdr-pure-gs/`.

## Capabilities

- **48-Byte WOFF2 Header Framing**: enforces `48 <= buf_len <= 2048`, signature `"wOF2"` (`0x774F4632`), SFNT flavor allowlist (`0x00010000`, `0x4F54544F` `"OTTO"`, `0x74727565` `"true"`), `reserved == 0`, exact `length == buf_len`, `1 <= numTables <= 32`, `totalSfntSize` anti-bomb bounds (`12 + numTables * 16 <= totalSfntSize <= 64 MiB`), and `totalCompressedSize` bounds (`0 < totalCompressedSize <= buf_len - dir_end`).
- **Canonical UIntBase128 & Table Directory Guards**: strictly decodes up to 5-byte UIntBase128 varints (rejects leading `0x80`, `>5` bytes, overflow, and truncation), validates known tag indices (`0..62`) or explicit printable ASCII 4-byte tags (`flag == 63`), enforces `glyf`/`loca` `transformVersion` allowlist (`0`/`3`), and validates `transformLength` when transformed.
- **Optional Metadata & Private Blocks**: verifies `metaOffset`/`metaLength`/`metaOrigLength` and `privOffset`/`privLength` are either all zero or non-overlapping, in-bounds, and ordered after the compressed data section.

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no nested `iterate`, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile woff2_hdr_pure_gs_gate.gs woff2_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` (stdin framing: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`) with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `woff2_hdr_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `woff2_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document

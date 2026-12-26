# W3C WOFF 1.0 Font Format Header & Directory Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **W3C WOFF 1.0** font format headers and table directories under `selfhost-pure-gs/integrations/woff-hdr-pure-gs/`.

## Capabilities

- **44-Byte WOFF Header Framing**: enforces `44 <= buf_len <= 2048`, signature `"wOFF"` (`0x774F4646`), SFNT flavor allowlist (`0x00010000`, `0x4F54544F` `"OTTO"`, `0x74727565` `"true"`), `reserved == 0`, exact `length == buf_len`, `1 <= numTables <= 32`, `44 + numTables * 20 <= buf_len`, and `totalSfntSize` anti-bomb bounds (`12 + numTables * 16 <= totalSfntSize <= 64 MiB`).
- **Table Directory & Security Guards**: enforces printable ASCII 4-byte tags (`0x20..0x7E`), strictly ascending unsigned tag order (rejects unsorted and duplicate tags), 4-byte aligned `offset >= dir_end`, `0 < compLength <= origLength`, overflow-safe bounds checks, and pairwise anti-overlap across all table ranges.
- **Optional Metadata & Private Blocks**: verifies `metaOffset`/`metaLength`/`metaOrigLength` and `privOffset`/`privLength` are either all zero or non-overlapping, in-bounds, and ordered after the 4-byte padded table/metadata sections.

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no nested `iterate`, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile woff_hdr_pure_gs_gate.gs woff_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` (stdin framing: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`) with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `woff_hdr_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `woff_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document

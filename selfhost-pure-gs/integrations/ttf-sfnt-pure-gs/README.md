# OpenType / TrueType SFNT Table Directory Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **OpenType / TrueType SFNT** table directories under `selfhost-pure-gs/integrations/ttf-sfnt-pure-gs/`.

## Capabilities

- **12-Byte Offset Table Framing**: enforces `12 <= buf_len <= 2048`, `sfntVersion` allowlist (`0x00010000`, `0x4F54544F` `"OTTO"`, `0x74727565` `"true"`), `1 <= numTables <= 32`, exact `searchRange`/`entrySelector`/`rangeShift` consistency, and `12 + numTables * 16 <= buf_len`.
- **Table Record & Anti-Overlap Guards**: enforces printable ASCII 4-byte tags (`0x20..0x7E`), strictly ascending unsigned tag order (rejects unsorted and duplicate tags), overflow-safe `offset >= dir_end` / `length > 0` / `offset + length <= buf_len` bounds (rejecting high-bit-set 32-bit offsets/lengths), and pairwise anti-overlap checks across all table ranges.
- **`head` Table Sanity**: requires `head` table with `length >= 54`, `magicNumber == 0x5F0F3CF5`, and `16 <= unitsPerEm <= 16384`.

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no nested `iterate`, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile ttf_sfnt_pure_gs_gate.gs ttf_sfnt_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` (stdin framing: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`) with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `ttf_sfnt_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `ttf_sfnt_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document

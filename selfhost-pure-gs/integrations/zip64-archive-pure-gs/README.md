# zip64-archive-pure-gs

Standalone deterministic Pure-GS zero-libc ZIP / ZIP64 archive parser and security verifier.

## Files

- `zip64_archive_pure_gs_gate.gs` — Pure-GS source (zero recursion, strict single-use linear `s:ints` passing, zero edits to `std/`).
- `zip64_archive_pure_gs_gate.elf` — Deterministic zero-libc ELF64 gate (`15,338` B, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest for `README.md`, `zip64_archive_pure_gs_gate.gs`, and `zip64_archive_pure_gs_gate.elf`.

## Scope & Checks (`40/40 PASS`)

1. **Signatures & Truncation (1–10)**: `PK\x03\x04` (LFH), `PK\x01\x02` (CDH), `PK\x05\x06` (EOCD), `PK\x06\x06` (ZIP64 EOCD), `PK\x06\x07` (ZIP64 Locator), plus invalid signature and truncated header rejection.
2. **ZIP64 Extra Field `0x0001` (11–14)**: valid sizes `16`/`24`, reject wrong header ID (`0x0002`) and truncated payloads.
3. **LFH ↔ CDH Consistency (15–18)**: matching method/CRC/compressed/uncompressed sizes, reject mismatches.
4. **Zip-Slip & Symlink Guard (19–28)**: accept safe `dir/a.txt` and regular file mode `0o100644`, reject empty, `../evil`, `a/../b`, `..`, leading `/`, backslash `\`, embedded NUL, and POSIX symlink mode `0o120777`.
5. **Overlapping Ranges & Zip-Bomb Cap (29–36)**: accept disjoint ranges, reject overlapping/contained ranges, enforce 100x compression ratio cap (reject 200x and `csize=0, usize>0`).
6. **IEEE 802.3 CRC-32 (37–40)**: exact CRC-32 on `""` (`0x00000000`) and `"123456789"` (`0xCBF43926` / `-873187034`), pass match verification, reject mismatch.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/zip64-archive-pure-gs/zip64_archive_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/zip64-archive-pure-gs/zip64_archive_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Executed with `env -i PATH=""` and stdin `struct.pack("<Q", 8192) + b"\x00" * 32768`.

- ELF64 SHA-256: `87c432548f63d39bf886502e7ba8b47b24fd41f60f8657d7fe2a6287c1dc6cbc`
- `DET=true` (`66 ms` / `65 ms`), `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run output SHA-256 parity: `5e152d4fe73c9a320e05f15b7c216a6795fec42f6bac295e578064f10a7f9d24`
- Summary tuple `s[7936..7943]`: `(1, 40, 40, 0, 1, 1, 1, 1514755126)` (`abi_ver=1`, magic `0x5A495036` `"ZIP6"`)

# PKZIP LFH/CDH/EOCD Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for PKZIP archives (`zip_cdh_eocd_pure_gs_gate.{gs,elf}`).

## Verified Scope
- Exact LE32 signatures: LFH (`0x04034B50`), CDH (`0x02014B50`), EOCD (`0x06054B50`).
- Structural bounds: `eocd.disk == 0`, `eocd.cd_disk == 0`, `eocd.disk_entries == eocd.total_entries`, exact `cd_offset + cd_size == eocd_offset`, exact EOCD comment length (`eocd_offset + 22 + comment_len == buf_len`), and entry count match (`LFH == CDH == eocd.total_entries`).
- Compression method allowlist: `0` (STORE, `uncompressed == compressed`) and `8` (DEFLATE).
- Zip-Slip & path safety: rejects empty filenames, leading `/`, `\`, NUL/control bytes, `..` path segments, and symlink mode `0xA000`.
- Anti-zip-bomb caps: `total_entries <= 32`, `uncompressed_size <= 16 MB` (`16777216`), and `uncompressed_size <= compressed_size * 100` for deflated entries.
- Strict linear `s:ints` (zero recursion, zero nested `iterate`, single-use `fn __l_*` helpers, no signed i32 bit-31 shifts).

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/zip-cdh-eocd-pure-gs/zip_cdh_eocd_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/zip-cdh-eocd-pure-gs/zip_cdh_eocd_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Executed under `env -i PATH=""` with 8192-word region framing (`struct.pack("<Q", 8192) + bytes(8192 * 8)` -> `32,768 B` stdout).
Checks: `44/44 PASS` (16 positive, 28 negative/fail-closed).

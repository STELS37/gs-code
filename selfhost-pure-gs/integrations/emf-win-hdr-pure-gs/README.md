# Pure-GS Zero-Libc Microsoft Enhanced Metafile (`.emf`) Header & Walk Guard

Standalone deterministic Pure-GS (`s:ints`, zero-libc, no recursion, no nested `iterate`) verifier gate for Microsoft Enhanced Metafile 88-byte `ENHMETAHEADER` and iterative EMR entry walk to `EMR_EOF` (`14`).

## Checks (44/44)
- Header framing: `buf_len >= 88`, LE32 `iType == 1` (`EMR_HEADER`), `nSize >= 88`, `nSize % 4 == 0`, `nSize <= buf_len`, `" EMF"` (`0x20 0x45 0x4D 0x46`) signature at offset 40, `nVersion == 0x00010000`, `nBytes == buf_len`, `1 <= nRecords <= 32`, `1 <= nHandles <= 4096`, bit-31 high-bit rejection.
- Bounds & walk guards: signed `rclBounds` and `rclFrame` ordering (`left <= right`, `top <= bottom`), iterative walk verifying `rec_size >= 8`, 4-byte alignment, exact consumption of `buf_len`, exact entry count `== nRecords`, and final entry `iType == 14` (`EMR_EOF`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/emf-win-hdr-pure-gs/emf_win_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/emf-win-hdr-pure-gs/emf_win_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Output layout (`8192` LE `i32`): `vals[0..43]` per-check pass flags, `vals[60] = passed`, `vals[61] = total`.

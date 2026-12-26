# Pure-GS Zero-Libc Aldus Placeable Windows Metafile (`.wmf`) Guard

Standalone deterministic Pure-GS (`s:ints`, zero-libc, no recursion, no nested `iterate`) verifier gate for 22-byte APM header, 18-byte `META_HEADER`, 16-bit XOR checksum, and iterative entry walk to `META_EOF`.

## Checks (42/42)
- APM + `META_HEADER` framing: `buf_len >= 40` (even), LE32 `key == 0x9AC6CDD7`, `hmf == 0`, `reserved == 0`, signed bbox ordering (`left <= right`, `top <= bottom`), `inch > 0`, exact 16-bit XOR checksum over first 10 LE16 words, `mtType` in `{1, 2}`, `mtHeaderSize == 9`, `mtVersion` in `{0x0100, 0x0300}`, `22 + mtSize * 2 == buf_len`.
- Entry walk & security guards: walks from offset 40 checking LE32 `rdSize >= 3` (no bit-31 set), LE16 `rdFunction`, cap `<= 32` entries, exact consumption of `buf_len`, and final entry `META_EOF` (`rdSize == 3`, `rdFunction == 0x0000`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/wmf-placeable-hdr-pure-gs/wmf_placeable_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/wmf-placeable-hdr-pure-gs/wmf_placeable_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Output layout (`8192` LE `i32`): `vals[0..41]` per-check pass flags, `vals[60] = passed`, `vals[61] = total`.

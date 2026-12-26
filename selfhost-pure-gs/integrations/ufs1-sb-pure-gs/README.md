# Pure-GS Zero-Libc BSD UFS1/FFS Superblock Guard

Standalone deterministic Pure-GS (`s:ints`, zero-libc, no recursion, no nested `iterate`) verifier gate for BSD UFS1/FFS 1536-byte superblocks (`fs_magic == 0x00011954` at offset 1372).

## Checks (44/44)
- Framing & magic: `buf_len >= 1536`, LE32 `fs_magic == 0x00011954` (`54 19 01 00`) at offset 1372, power-of-two `fs_bsize` in `[4096, 65536]`, `fs_fsize` in `[512, fs_bsize]`, `fs_bsize / fs_fsize` in `{1, 2, 4, 8}`, `fs_frag` and `fs_bshift`/`fs_fshift`/`fs_fragshift` consistency.
- Geometry & security guards: `fs_ncg` in `[1, 1024]`, `fs_size >= fs_dsize > 0`, `fs_ipg` and `fs_fpg` in `[1, 65536]`, `fs_clean` in `{0, 1}`, bit-31 high-bit rejection on key LE32 fields.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ufs1-sb-pure-gs/ufs1_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ufs1-sb-pure-gs/ufs1_sb_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Output layout (`8192` LE `i32`): `vals[0..43]` per-check pass flags, `vals[60] = passed`, `vals[61] = total`.

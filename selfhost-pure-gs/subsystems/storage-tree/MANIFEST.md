# Pure-GS Subsystem: `storage-tree` (`src/selfhost/storage-tree.gs`)

- **Sources**: unmodified `src/selfhost/storage-tree.gs` (`9,631 B`, 59 functions)
- **Entrypoint**: `avl_region(s:ints,root:int,start:int,count:int,by_size:bool) -> ints` (`--ordinal 58`)
- **Build Flags**: `--ordinal 58 --regions 1 --scalars 4 --geo 1048576,0,0 --region-result` (no `--zero-owned`)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/storage-tree.elf` (`24,730 B`)
- **SHA-256**: `f5c02c646d1d51256f6689d3f9b4dea619e0cb3938c691889774ccc62352fdb9`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED 12/12 functional & guard parity** on balanced 7-node AVL region (`find` hit/miss, `resize` by offset, `rekey` by size rotating root `69->70`, and 6/6 no-op bounds guards: `count=0`, `count=-1`, `start<66`, `root<0`, `root>=start`, `6*(start+count)>len`). Note: `src/generated/native-storage-tree.mjs` uses SoA layout via `bindTreeWords`, whereas `storage-tree.gs` uses 6-word AoS records (`6*n+field`).
- **Latency** (`env -i PATH=""`, 12 runs): ELF `min=0.99ms`, `p50=1.33ms`, `max=2.27ms`
- **Wire ABI (`native-linux-regions-v1`)**: `u64le(len0), i64le(root), i64le(start), i64le(count), i64le(by_size) || s[len0]`. Output: `s[len0]` (`i32le`).

# Pure-GS Staging Bundle 87 (`bundle-87`)

Zero-libc static ELF64 pure-GS cores (`env -i PATH=""`, `stack98-rc/gen4`).

## Included Cores (3/3)

1. **`next-259`** — `graph.mjs` (`11fc7838a6653ba1e727ceb40a3c330723ca7226ae6fee08a949fe4363fa93bf`)
   - `src/gs_graph_core.gs`: `1,077 B`, mode `0644`, SHA-256 `62a8d34774dc1b72e86c22acc3d6ea3ee04bf7ba20cd576f88c60ac2b2b144c8`
   - `bin/gs_graph_core.elf`: `3,392 B`, mode `0755`, SHA-256 `f9124c3b9a32ace8f39d78fd50c3f05b8c5a0a774b67c5dc2875c2a0e6df7b83`

2. **`next-260`** — `native-storage-backend.mjs` (`9baa2a2da588d1349e8da8341153bd24ba328992b56be55011c5927abf56a3b2`)
   - `src/gs_storage_backend_core.gs`: `794 B`, mode `0644`, SHA-256 `11028ae871f1e261a7c838051383ebb2011f372b896790458e681e394f823a80`
   - `bin/gs_storage_backend_core.elf`: `3,488 B`, mode `0755`, SHA-256 `48489a9b7fad74b3c081191de5338c169147aadb19981b77c8ee870864017ce6`

3. **`next-261`** — `generated/native-storage-rotate.mjs` (`496346a4999c4aa9301a7b062dbf0298e345e6cebb74f00130e4d0c26ea49fa7`)
   - `src/gs_storage_rotate_core.gs`: `1,108 B`, mode `0644`, SHA-256 `b832dffc0adce1438ca3814286ddcf44939688b8d086123d1f93c82f22e0623c`
   - `bin/gs_storage_rotate_core.elf`: `4,336 B`, mode `0755`, SHA-256 `f86108fa73e29a24287bba393d4b421f08b33a8e0f575badc1b5a4101d43b6f2`

## Totals & Invariants

- `.gs` total: `2,979 B` (3 files)
- ELF64 total: `11,216 B` (3 files)
- `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
- Gate runner: zero-Python `verify_all_3.sh` using `gs_bundle_gate.elf` and `gs_verify_all_3.elf`

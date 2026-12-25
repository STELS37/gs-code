# Pure-GS Staging Bundle 88 (`bundle-88`)

Zero-libc static ELF64 pure-GS cores (`env -i PATH=""`, `stack98-rc/gen4`, `--scalars 8`).

## Included Cores (3/3)

1. **`next-262`** — `src/gs_native_optimization_core.gs` (`586 B`, `0644`, `7e31675ea690ad609d179edb8c37277f745fd53fbe396964e6e0999daa555a71`) / `bin/gs_native_optimization_core.elf` (`2,640 B`, `0755`, `b2c859aafcf65e1ff6f9e182ac8f7ec88942fd002943f20bb7b2de3ab533b821`)
2. **`next-263`** — `src/gs_native_material_core.gs` (`577 B`, `0644`, `ac4aae0f7a261a21b4535481c17ae4733d8edf2a3c6d5a9ca43c441e4d3148e2`) / `bin/gs_native_material_core.elf` (`2,672 B`, `0755`, `b268ea1165ae8c9340218af03acc9812ab43badfec1e4b039be7723daef69cf0`)
3. **`next-265`** — `src/native_affine_core.gs` (`1,150 B`, `0644`, `5dbe39831ea7c643f37eb5a4191c8f867066623704b8807f4b4ae7088c49aed7`) / `bin/native_affine_core.elf` (`3,792 B`, `0755`, `c0aa66c336f36e9d880ed0388d8e9dd6c1412e67535a4a0d263f4f7dc8ff22f1`)

## Totals & Invariants

- `.gs` total: `2,313 B` (3 files)
- ELF64 total: `9,104 B` (3 files)
- `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

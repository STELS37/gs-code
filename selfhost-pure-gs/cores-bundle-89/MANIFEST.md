# Pure-GS Staging Bundle 89 (`bundle-89`)

Zero-libc static ELF64 pure-GS cores (`env -i PATH=""`, `stack98-rc/gen4`, `--scalars 8`).

## Included Cores (3/3)

1. **`next-264`** — `src/gs_native_vector_core.gs` (`630 B`, `0644`, `7a29f08d3ecf58f6eb51a0796d73f17fbbf75f1dcee3586e0d0d9fe10211a050`) / `bin/gs_native_vector_core.elf` (`2,768 B`, `0755`, `b28a2ba17c5cb8010fb395579003a8f6b95f4bee9903716f89fd80c70b70b722`)
2. **`next-266`** — `src/gs_native_raster_core.gs` (`975 B`, `0644`, `998af032ad84cef9dddeabe38434ca0092e9755f69d20ca98f737232c272e45e`) / `bin/gs_native_raster_core.elf` (`3,632 B`, `0755`, `dc4d27d84c673327d6ffc2423440ad39656b9854a721d43dcc091a480cae241b`)
3. **`next-267`** — `src/native_motion_core.gs` (`746 B`, `0644`, `ec4a879958c44a30a2011975a616361522cc135f369e18d04b0424861a702f43`) / `bin/native_motion_core.elf` (`3,424 B`, `0755`, `82b39c891385b9ee2af7278c6c89be054b5c569369cefca8f650e1d83105b100`)

## Totals & Invariants

- `.gs` total: `2,351 B` (3 files)
- ELF64 total: `9,824 B` (3 files)
- `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

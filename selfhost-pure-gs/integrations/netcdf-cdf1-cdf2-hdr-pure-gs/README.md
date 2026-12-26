# netcdf-cdf1-cdf2-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for **Unidata NetCDF-3 Classic (`"CDF\x01"`) and 64-bit Offset (`"CDF\x02"`)** headers, `numrecs`, `dim_list`, `gatt_list`, and `var_list` tag/bounds/XDR-padding rules.

## Build & Artifacts
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `netcdf_cdf1_cdf2_hdr_pure_gs_gate.elf` (`41898` B, sha256 `411fc24e78ae63cd699a40e37dfd499e44b70e21242d084bd90fba530e56dd74`)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`

## Validation Rules
- `buf_len >= 20`, 3-byte ASCII magic `"CDF"`, `version` in `{1, 2}`, BE32 `numrecs` (including `0xFFFFFFFF` streaming).
- Sequential sections with 4-byte XDR alignment and zero-padding verification:
  - `dim_list`: `ABSENT (0, 0)` or `NC_DIMENSION (0x0A)` + `nelems` (`1..32`).
  - `gatt_list`: `ABSENT (0, 0)` or `NC_ATTRIBUTE (0x0C)` + `nelems` (`1..32`).
  - `var_list`: `ABSENT (0, 0)` or `NC_VARIABLE (0x0B)` + `nelems` (`1..32`).
- Validates XDR name length (`1..64`, bit-31 safe), bounds `<= buf_len`, zero-padded trailing bytes, `nc_type` in `1..6`, and CDF-1/CDF-2 variable `begin` offset sizing.

## Self-Test
- Geometry: `nw=8192` (`32768` payload bytes)
- Result: `PASS=44 FAIL=0 TOTAL=44 ALL_OK=1` (`MAGIC=0x4E434446`)
- 2-run SHA-256 parity under `env -i PATH=""`: `81eabb7a6e389361a03abacfb7b3baf6b0ec2dead757f621d25ec923dad9bbc1`

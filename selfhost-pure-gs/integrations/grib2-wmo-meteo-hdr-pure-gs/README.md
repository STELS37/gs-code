# grib2-wmo-meteo-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for **WMO GRIB2 (`"GRIB"` Edition 2)** meteorological message Indicator Section 0, inner Sections `1..7` length/number walk, and closing `"7777"` End Section.

## Build & Artifacts
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `grib2_wmo_meteo_hdr_pure_gs_gate.elf` (`32106` B, sha256 `763a6aaaa0c1061edf41f0c1b5cef19e93f99b98a1ebcc5b541f47f3ffaa2ddb`)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`

## Validation Rules
- `buf_len >= 20`, Section 0 magic `"GRIB"`, reserved bytes `4..5 == 0x0000`.
- `discipline` at byte `6` in `{0, 1, 2, 3, 4, 10, 20}`, `edition` at byte `7 == 2`.
- BE64 `total_len` at bytes `8..15`: upper 4 bytes `0`, lower BE32 bit-31 safe `== buf_len`.
- Flat inner section walk (`1..7`): `BE32 sec_len >= 5`, bit-31 safe, `sec_num` in `1..7`, starts with Section 1, no repeated Section 1, supports repeating `2..7` loops, lands exactly on `buf_len - 4`.
- Closing 4-byte ASCII `"7777"` End Section at `buf_len - 4`.

## Self-Test
- Geometry: `nw=8192` (`32768` payload bytes)
- Result: `PASS=44 FAIL=0 TOTAL=44 ALL_OK=1` (`MAGIC=0x47524932`)
- 2-run SHA-256 parity under `env -i PATH=""`: `eaf4a1c65ba8996620f3a0a1691d8892fb2ce78aca30271d59e844147ad118f8`

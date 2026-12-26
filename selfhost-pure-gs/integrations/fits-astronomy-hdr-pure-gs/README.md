# fits-astronomy-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for NASA FITS (Flexible Image Transport System `.FITS`/`.FIT`) 2880-byte blocks and 80-byte ASCII card primary headers.

## Validated Rules
- Buffer length `>= 2880` and exact multiple of `2880`.
- Printable ASCII (`0x20..0x7E`) in every 80-byte card up to and including `END`.
- Card 0: exact fixed-format `SIMPLE  =                    T`.
- Card 1: `BITPIX  = ` with integer value in `{8, 16, 32, 64, -32, -64}`.
- Card 2: `NAXIS   = ` with integer value in `0..9`.
- Cards `3..2+NAXIS`: sequential `NAXIS1..NAXISk` cards with non-negative integer values.
- Exact `END` card (`"END"` + 77 ASCII spaces).
- All remaining bytes in the final header 2880-byte block padded with ASCII space `0x20` (subsequent data blocks permitted).

## Files
- `fits_astronomy_hdr_pure_gs_gate.gs` — Pure-GS S1 validator & 44-vector self-test gate.
- `fits_astronomy_hdr_pure_gs_gate.elf` — Deterministically compiled static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest.

## Build & Run
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/fits-astronomy-hdr-pure-gs/fits_astronomy_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/fits-astronomy-hdr-pure-gs/fits_astronomy_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Runtime ABI: stdin is `u64le(8192)` + `32768` zero bytes; stdout is `32768` bytes (`8192 x int32le`).
- `slot[0]` = `0x46495453` (`"FITS"`)
- `slot[1]` = `PASS` (44)
- `slot[2]` = `FAIL` (0)
- `slot[3]` = `TOTAL` (44)
- `slot[4]` = `ALL_OK` (1)
- `slot[300..343]` = per-vector pass flags (sum = 44)

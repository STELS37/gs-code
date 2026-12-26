# scl-zxspectrum-disk-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for ZX Spectrum TR-DOS `.scl` disk image 9-byte headers and 14-byte directory tables (`BL-051`).

## Checks Enforced
- Minimum buffer length `buf_len >= 9` (error `1`)
- Exact 8-byte ASCII signature `"SINCLAIR"` (`53 49 4E 43 4C 41 49 52`, error `2`)
- `num_files` in `[1, 128]` (error `3`)
- Directory & trailing checksum framing `9 + num_files * 14 + 4 <= buf_len` (error `4`)
- Each 14-byte entry: 8-byte printable ASCII filename (error `5`), extension in `{'B', 'C', 'D', '#'}` (error `6`), `sectors_count >= 1` (error `7`)
- Exact total image fit `9 + num_files * 14 + sum(sectors_count) * 256 + 4 == buf_len` (error `8`)

## ABI (Region 0, 4096 i32 LE words)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[64..]=bytes` (1 byte per i32 slot)
- Output: `[0]=1397313091` (`"SINC"`), `[1]=OK`, `[2]=ERR`, `[3]=VAL` (`total_sectors`), `[4]=PASS`, `[5]=TOTAL`

## Build & Verify
```sh
gs_driver_p3.elf --det-compile scl_zxspectrum_disk_pure_gs_gate.gs scl_zxspectrum_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

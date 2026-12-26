# msa-atarist-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Atari ST Magic Shadow Archiver (`.msa` `0x0E0F`) disk image 10-byte BE headers and track block framing (`BL-051`).

## Checks Enforced
- Minimum buffer length `buf_len >= 10` (error `1`)
- Exact BE16 magic `0x0E0F` (error `2`)
- `sectors_per_track` in `[1, 24]` (error `3`)
- `sides` in `{0, 1}` (error `4`)
- `start_track <= 85` (error `5`), `start_track <= end_track <= 85` (error `6`)
- Track block count `nblocks = (end_track - start_track + 1) * (sides + 1) <= 32` (error `7`)
- Track block header bounds `pos + 2 <= buf_len` (error `8`)
- Track `data_len` in `[1, sectors_per_track * 512]` (error `9`)
- Track body bounds `pos + 2 + data_len <= buf_len` (error `10`)
- Exact end-of-stream `final pos == buf_len` (error `11`)

## ABI (Region 0, 4096 i32 LE words)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[64..]=bytes` (1 byte per i32 slot)
- Output: `[0]=3599` (`0x0E0F`), `[1]=OK`, `[2]=ERR`, `[3]=VAL` (`nblocks`), `[4]=PASS`, `[5]=TOTAL`

## Build & Verify
```sh
gs_driver_p3.elf --det-compile msa_atarist_hdr_pure_gs_gate.gs msa_atarist_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

# Pure-GS Zero-Libc Scream Tracker 3 (`.s3m`) Header & Parapointer Guard

Standalone deterministic Pure-GS (`s:ints`, zero-libc, no recursion, no nested `iterate`) verifier gate for Scream Tracker 3 96-byte module headers, order lists, and instrument/pattern parapointer tables.

## Checks (44/44)
- Header framing: `buf_len >= 96`, `sig1 == 0x1A` (byte 28), `type == 16` (byte 29), exact `"SCRM"` magic at offset 44..47, even `ord_num` in `[1, 256]`, `ins_num <= 99`, `pat_num <= 100`.
- Security & table bounds: `global_vol <= 64`, `init_speed` in `[1, 255]`, `init_tempo` in `[32, 255]`, `96 + ord_num + ins_num * 2 + pat_num * 2 <= buf_len`, and all non-zero parapointer offsets satisfy `para * 16 <= buf_len`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/s3m-tracker-hdr-pure-gs/s3m_tracker_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/s3m-tracker-hdr-pure-gs/s3m_tracker_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Output layout (`8192` LE `i32`): `vals[0..43]` per-check pass flags, `vals[60] = passed`, `vals[61] = total`.

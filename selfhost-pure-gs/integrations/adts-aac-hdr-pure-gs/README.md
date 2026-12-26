# Pure-GS Zero-Libc MPEG-4 / MPEG-2 ADTS AAC Header & Stream Guard

Standalone deterministic Pure-GS (`s:ints`, zero-libc, no recursion, no nested `iterate`) verifier gate for ADTS AAC 7-byte/9-byte frame headers and exact frame chain walks.

## Checks (44/44)
- ADTS framing: `buf_len >= 7`, 12-bit syncword `0xFFF`, `layer == 0`, `protection_absent` header length (`7` or `9`), `profile` in `0..3`, `sampling_freq_idx` in `0..12` (rejects `13..15`), `channel_cfg` in `1..7` (rejects `0`).
- Stream & security guards: iterative walk up to 16 frames, `aac_frame_length >= hdr_len`, `pos + aac_frame_length <= buf_len`, exact consumption `pos == buf_len` (no truncation, trailing garbage, or desync).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/adts-aac-hdr-pure-gs/adts_aac_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/adts-aac-hdr-pure-gs/adts_aac_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Output layout (`8192` LE `i32`): `vals[0..43]` per-check pass flags, `vals[60] = passed`, `vals[61] = total`.

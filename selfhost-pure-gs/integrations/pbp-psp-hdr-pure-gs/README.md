# pbp-psp-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc validator for PlayStation Portable (`.pbp`) 40-byte archive headers and 8-section offset tables (`PARAM.SFO`, `ICON0.PNG`, `ICON1.PMF`, `PIC0.PNG`, `PIC1.PNG`, `SND0.AT3`, `DATA.PSP`, `DATA.PSAR`).

## Validated Structure & Guards
- Minimum length: `buf_len >= 40`.
- Magic (`0x00..0x03`): exact `00 50 42 50` (`"\0PBP"`).
- Version (`0x04..0x07`): exact LE32 `0x00010000`.
- 8 LE32 section offsets (`0x08..0x27`):
  - No bit-31 overflow (`b3 < 128` for all 8 offsets).
  - `offset[0] >= 40`.
  - Monotonically non-decreasing: `offset[0] <= offset[1] <= ... <= offset[7]`.
  - Non-empty `PARAM.SFO`: `offset[1] > offset[0]`.
  - Bounds check: `offset[7] <= buf_len`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pbp-psp-hdr-pure-gs/pbp_psp_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pbp-psp-hdr-pure-gs/pbp_psp_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Self-test output slots: `[0..43]` per-check flags (`1` = PASS), `[60]` = passed (`44`), `[61]` = total (`44`).

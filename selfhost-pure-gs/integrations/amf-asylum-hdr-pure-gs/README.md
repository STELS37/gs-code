# AMF (Asylum Music Format) Header & Sample Table Pure-GS Guard

Standalone deterministic Pure-GS zero-libc security verifier for Asylum Music Format (`.amf`) module headers and 64-entry sample descriptor tables.

## Verified Rules
- Header framing: `buf_len >= 294` bytes, exact 24-byte ASCII magic `"ASYLUM Music Format V1.0"`.
- Module parameters: `initial_speed` in `[1, 31]`, `initial_tempo` in `[32, 255]`, `num_samples` in `[1, 64]`, `num_patterns` in `[1, 256]`, `num_orders` in `[1, 256]`, `restart_pos < num_orders`.
- Order table: active entries `order[0..num_orders-1] < num_patterns`; inactive slots ignored.
- Sample descriptors: full table fits (`294 + 64 * 37 = 2662 <= buf_len`); each descriptor enforces `finetune <= 15`, `volume <= 64`, non-negative (no bit-31) LE32 `length`/`rep_start`/`rep_len`, and `rep_start + rep_len <= length` when `rep_len > 0`.

## Build & Run
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/amf-asylum-hdr-pure-gs/amf_asylum_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/amf-asylum-hdr-pure-gs/amf_asylum_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

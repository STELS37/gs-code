# rnc-propack-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc validator for Rob Northern Computing ProPack (`RNC\x01` / `RNC\x02`) 18-byte compressed archive headers.

## Validated Structure & Guards
- `strict_mode`: allowlist `{0, 1}` (`0` = `18 + packed_size <= buf_len`, `1` = `18 + packed_size == buf_len`).
- Minimum length: `buf_len >= 18`.
- Magic (`0x00..0x02`): exact ASCII `"RNC"`.
- Method (`0x03`): allowlist `{0x01, 0x02}`.
- BE32 `unpacked_size` (`0x04..0x07`): no bit-31 overflow (`b0 < 128`), `>= 1`, anti-bomb cap `<= 67108864`.
- BE32 `packed_size` (`0x08..0x0B`): no bit-31 overflow (`b0 < 128`), `>= 1`.
- `chunks_count` (`0x11`): `>= 1`.
- Payload fit: `18 + packed_size <= buf_len` (and exact equality when `strict_mode == 1`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rnc-propack-hdr-pure-gs/rnc_propack_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rnc-propack-hdr-pure-gs/rnc_propack_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Self-test output slots: `[0..43]` per-check flags (`1` = PASS), `[60]` = passed (`44`), `[61]` = total (`44`).

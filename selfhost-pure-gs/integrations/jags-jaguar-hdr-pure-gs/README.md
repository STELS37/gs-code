# jags-jaguar-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc validator for Atari Jaguar (`.j64`/`.jag`) cartridge ROM and ABS boot headers (64-byte slice or `0x400`-offset universal header).

## Validated Structure & Guards
- Mode allowlist: `mode == 0` (64-byte cartridge header slice) or `mode == 1` (`0x400`-offset universal header).
- Minimum length: `buf_len >= 64` (and `buf_len >= 1088` when `mode == 1`).
- `bus_width` (`0x00`): allowlist `{0x00, 0x01, 0x02, 0x04}`.
- Reserved bytes `0x01..0x03` and `0x10..0x17`: must all be `0x00`.
- `mem_config` (`0x04`): must be in `0..15`.
- BE32 `rom_start_addr` (`0x08..0x0B`):
  - No bit-31 overflow (`b0 < 128`).
  - 4-byte aligned (`addr % 4 == 0`).
  - In cartridge ROM range `0x800000..0xDFFFFF` or RAM-boot ABS address `0x00004000`.
- BE32 `cart_id` (`0x0C..0x0F`): non-zero and no bit-31 overflow (`b0 < 128`).
- Universal header (`mode == 1`): exact ASCII `"ATARI"` at slice offset `0x20`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/jags-jaguar-hdr-pure-gs/jags_jaguar_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/jags-jaguar-hdr-pure-gs/jags_jaguar_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Self-test output slots: `[0..43]` per-check flags (`1` = PASS), `[60]` = passed (`44`), `[61]` = total (`44`).

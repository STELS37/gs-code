# sord-m5-rom-hdr-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for Sord M5 `.rom`/`.bin` Z80 cartridge header (`0x00..0x0F`, mapped at `0x2000`) and start-address table.

## Checks

- `header_id` (`0x00`): `0x00` (BASIC), `0x01` (machine), or `0x02` (standard cart).
- LE16 `start_addr` (`0x01..0x02`): `0x2000..0x5FFF`.
- LE16 `nmi_or_sub_addr` (`0x03..0x04`): `0x2000..0x5FFF`.
- LE16 `rom_end_addr` (`0x05..0x06`): `>= start_addr` and `<= 0x6FFF`.
- `rom_size_kb` (`0x07`): allowlist `{4, 8, 12, 16, 20, 24}`.
- `flags` (`0x08`): bits `0..1` allowed, reserved bits `2..7` must be `0`.
- Reserved bytes (`0x09..0x0F`): all `0x00`.

## Build & Self-Test

```sh
DRV=selfhost-pure-gs/bin/gs_driver_p3.elf
DIR=selfhost-pure-gs/integrations/sord-m5-rom-hdr-pure-gs
"$DRV" --det-compile "$DIR/sord_m5_rom_hdr_pure_gs_gate.gs" "$DIR/sord_m5_rom_hdr_pure_gs_gate.elf" --geo 16384,0,0 --region-result
```

Runtime expects `<Q` header (`16384`) followed by `16384 * 4` zero bytes on stdin under `env -i PATH=""`. Summary slots at `s[16000..16006]` report `overall_ok=1`, `passed=44`, `total=44`, `first_fail=0`, `group_a_passed=22`, `group_b_ok=1`, `magic=0x534d35` (`"SM5"`).

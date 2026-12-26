# gmaster-rom-hdr-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for Hartung Game Master `.bin` uPD78C11 cartridge ROM header (`0x00..0x1F`, mapped at `0x0000`), vector table, and bounds.

## Checks

- LE16 `reset_vector` (`0x00..0x01`) and `int_vector` (`0x02..0x03`): `0x0000..0x3FFF`.
- `rom_size_kb` (`0x04`): allowlist `{8, 16, 32, 64}`.
- `bank_mode` (`0x05`): `0` (flat) or `1` (switched).
- `magic_id` (`0x06..0x07`): exact ASCII `"GM"` (`0x47 0x4D`).
- `flags` (`0x08`): bits `0..1` allowed, reserved bits `2..7` must be `0`.
- Reserved bytes (`0x09..0x0F`, `0x18..0x1D`): all `0x00`.
- Title (`0x10..0x17`): 8 printable ASCII bytes (`0x20..0x7E`).
- Header checksum (`0x1E..0x1F`): LE16 additive sum of bytes `0x00..0x1D` mod `65536`.

## Build & Self-Test

```sh
DRV=selfhost-pure-gs/bin/gs_driver_p3.elf
DIR=selfhost-pure-gs/integrations/gmaster-rom-hdr-pure-gs
"$DRV" --det-compile "$DIR/gmaster_rom_hdr_pure_gs_gate.gs" "$DIR/gmaster_rom_hdr_pure_gs_gate.elf" --geo 16384,0,0 --region-result
```

Runtime expects `<Q` header (`16384`) followed by `16384 * 4` zero bytes on stdin under `env -i PATH=""`. Summary slots at `s[16000..16006]` report `overall_ok=1`, `passed=44`, `total=44`, `first_fail=0`, `group_a_passed=22`, `group_b_ok=1`, `magic=0x474d52` (`"GMR"`).

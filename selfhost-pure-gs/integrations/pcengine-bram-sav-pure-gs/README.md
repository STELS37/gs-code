# pcengine-bram-sav-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for PC Engine / TurboGrafx-CD BRAM (`"HUBM"`) 2KB/8KB backup RAM header and save entry chain.

## Checks

- Header magic at `0x00..0x03`: exact ASCII `"HUBM"` (`72, 85, 66, 77`).
- LE16 `end_addr` at `0x04..0x05`: `0x8000..0xFFFF` (`32768..65535`).
- LE16 `free_ptr` at `0x06..0x07`: `0x8010..end_addr` (`32784..end_addr`).
- Reserved bytes `0x08..0x0F`: all `0x00`.
- Flat iterative entry chain walk from `0x10` (LE16 `entry_size`, LE16 `checksum`, 10-byte printable ASCII/space name `0x20..0x7E`), requiring strict `entry_size == 0` termination within `free_ptr - 0x8000` and `buf_len`.

## Build & Self-Test

```sh
DRV=selfhost-pure-gs/bin/gs_driver_p3.elf
DIR=selfhost-pure-gs/integrations/pcengine-bram-sav-pure-gs
"$DRV" --det-compile "$DIR/pcengine_bram_sav_pure_gs_gate.gs" "$DIR/pcengine_bram_sav_pure_gs_gate.elf" --geo 16384,0,0 --region-result
```

Runtime expects `<Q` header (`16384`) followed by `16384 * 4` zero bytes on stdin under `env -i PATH=""`. Summary slots at `s[16000..16006]` report `overall_ok=1`, `passed=44`, `total=44`, `first_fail=0`, `group_a_passed=22`, `group_b_ok=1`, `magic=0x485542` (`"HUB"`).

# nintendo-gbx-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for Game Boy / GBC `.gbx` 64-byte metadata footers (`"GBX!"`).

## Validated Rules
- Buffer length >= 64 bytes (`0x40`)
- Exact 4-byte ASCII magic `"GBX!"` (`0x47 0x42 0x58 0x21`) at `0x3C..0x3F`
- BE32 `major_ver == 1` (`0x34..0x37`) and `minor_ver == 0` (`0x38..0x3B`)
- BE32 `footer_size >= 64` (`0x30..0x33`), no bit-31 signed `i32` overflow
- 4-byte ASCII `mapper_id` (`0x00..0x03`) in `{"ROM\0", "MBC1", "MBC2", "MBC3", "MBC5", "MBC7", "HuC1", "HuC3"}`
- `battery_flag` (`0x04`), `rumble_flag` (`0x05`), `timer_flag` (`0x06`) each in `{0, 1}`
- BE32 `rom_size` (`0x08..0x0B`): no bit-31 overflow, `>= 32768`, multiple of `16384` (16 KiB)
- BE32 `ram_size` (`0x0C..0x0F`): no bit-31 overflow, in `{0, 512, 2048, 8192, 32768, 65536, 131072}`

## Build & Run
Built deterministically via `selfhost-pure-gs/bin/gs_driver_p3.elf`:
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  nintendo_gbx_hdr_pure_gs_gate.gs nintendo_gbx_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs `s[0]=0x47425821` (`"GBX!"`), `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK` (`1`), with per-vector status flags in `s[16..59]`.

## Self-Test Coverage
- `44` built-in self-test vectors (`16` valid, `28` invalid) covering truncation, `"GBX!"` magic, versions, `footer_size` overflow/bounds, mapper allowlist, boolean flags, and `rom_size`/`ram_size` overflow and alignment checks.

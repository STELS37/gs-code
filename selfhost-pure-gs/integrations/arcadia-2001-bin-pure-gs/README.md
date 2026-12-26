# arcadia-2001-bin-pure-gs

Pure-GS zero-libc static ELF64 validator gate for Emerson Arcadia 2001 `.bin` Signetics 2650 cartridge ROM headers and vector tables.

## Validated Rules
- Buffer length >= 16 bytes (`0x10`)
- Non-all-`0x00` and non-all-`0xFF` header guards across `0x00..0x0F`
- Cartridge present byte `magic_0 == 0x55` at `0x00`
- BE16 `start_addr` (`0x01..0x02`) in valid Signetics 2650 ROM window `0x0000..0x1FFF`
- BE16 `irq_vector` (`0x03..0x04`) in `0x0000..0x1FFF`
- `rom_size` allowlist `{2048, 4096, 8192}` and `rom_size <= buf_len`
- Printable ASCII metadata/title/flags (`0x05..0x0F`): bytes in `0x20..0x7E` with strict all-zero trailing NUL-padding

## Build & Run
Built deterministically via `selfhost-pure-gs/bin/gs_driver_p3.elf`:
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  arcadia_2001_bin_pure_gs_gate.gs arcadia_2001_bin_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs `s[0]=0x41323031` (`"A201"`), `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK` (`1`), with per-vector status flags in `s[16..59]`.

## Self-Test Coverage
- `44` built-in self-test vectors (`16` valid, `28` invalid) covering truncation, all-00/all-FF guards, `0x55` magic, `start_addr`/`irq_vector` bounds, `rom_size` allowlist and buffer bounds, and ASCII/NUL-padding metadata rules.

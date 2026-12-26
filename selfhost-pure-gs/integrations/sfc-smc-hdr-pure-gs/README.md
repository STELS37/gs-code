# sfc-smc-hdr-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for **Super Famicom / SNES (`.smc`/`.sfc`) 512-byte copier header detection** and **internal 64-byte LoROM/HiROM/ExHiROM ROM header + checksum/complement verification**.

## Scope
- **Copier & File Bounds**: accepts headerless `.sfc` (`file_len % 1024 == 0`) or 512-byte SMC copier header (`file_len % 1024 == 512`), `32768 <= rom_len`, `file_len <= 16777728` (16 MiB + 512 B), and requires `rom_len >= 65536` for HiROM/ExHiROM modes.
- **Internal 64-byte Header (`0xFFC0..0xFFFF`)**:
  - `0x00..0x14`: 21-byte printable ASCII title (`0x20..0x7E`).
  - `0x15`: map mode allowlist (`0x20`, `0x21`, `0x23`, `0x25`, `0x30`, `0x31`, `0x32`, `0x35`).
  - `0x16`: ROM type allowlist (`0x00..0x05`, `0x13..0x15`, `0x1A`, `0x25`, `0x33..0x35`, `0x43`, `0x45`, `0x55`, `0xE3`, `0xE5`, `0xF3..0xF9`).
  - `0x17`: ROM size code (`0x07..0x0D`).
  - `0x18`: SRAM size code (`0x00..0x07`).
  - `0x19`: destination/region code (`0x00..0x14`).
  - `0x1A..0x1B`: developer ID and version byte (byte range `0x00..0xFF`).
  - `0x1C..0x1D` & `0x1E..0x1F`: LE16 complement & LE16 checksum enforcing exact `(checksum + complement) == 0xFFFF` and bit-by-bit `(checksum ^ complement) == 0xFFFF`.
- **Strict Pure-GS**: linear `s: ints`, flat `iterate()`, no recursion, no bit-31 shifts, zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`).

## Build
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sfc-smc-hdr-pure-gs/sfc_smc_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sfc-smc-hdr-pure-gs/sfc_smc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Runtime ABI
- Stdin: `uint64 LE(8192)` + `32768` zero bytes (runs under `env -i PATH=""`).
- Stdout: `32768` bytes (`8192 x int32 LE`):
  - `s[0]`: magic `0x53464347` (`"SFCG"`)
  - `s[1]`: `PASS` (`46`)
  - `s[2]`: `FAIL` (`0`)
  - `s[3]`: `TOTAL` (`46`)
  - `s[4]`: `ALL_OK` (`1`)
  - `s[10 + idx*3 .. +2]`: `(ok, expected, got)` for all 46 self-test vectors.

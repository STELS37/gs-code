# nintendo-snes-sfc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the **SNES LoROM/HiROM/ExHiROM internal 64-byte ROM header** (`0xFFC0..0xFFFF` / `0x7FC0..0x7FFF`, mapped at `0x00..0x3F`).

## Validated Fields
- `0x00..0x14` (21 B): `title` — printable ASCII/space (`0x20..0x7E`)
- `0x15` (1 B): `map_mode` — allowlist `{0x20, 0x21, 0x22, 0x23, 0x25, 0x30, 0x31, 0x32, 0x35}`
- `0x16` (1 B): `cart_type`
- `0x17` (1 B): `rom_size_code` in `0x07..0x0D`
- `0x18` (1 B): `sram_size_code` in `0x00..0x08`
- `0x19` (1 B): `country_code` in `0x00..0x14`
- `0x1A` (1 B): `dev_id`
- `0x1B` (1 B): `version`
- `0x1C..0x1D` (2 B): LE16 `checksum_complement`
- `0x1E..0x1F` (2 B): LE16 `checksum`, requiring `(checksum ^ checksum_complement) == 0xFFFF` (verified byte-wise as `(comp_lo + csum_lo == 255) && (comp_hi + csum_hi == 255)`)

## Build & Properties
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Static zero-libc ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Binary size: `` bytes
- Build / ELF SHA-256 (2x parity under `env -i PATH=""`): ``
- Runtime stdout SHA-256 (2x parity under `env -i PATH=""`, 32,768 B): ``
- Self-tests: `44/44 PASS` (`MAGIC=0x534e4553`, `DET_SUM=990`)

## Files
- `nintendo_snes_sfc_hdr_pure_gs_gate.gs`
- `nintendo_snes_sfc_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`

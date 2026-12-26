# nds-rom-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Nintendo DS (`.nds`) 512-byte ROM headers with ARM9/ARM7/FNT/FAT bounds and CRC16-Modbus checksum (`BL-051`).

## Checks Enforced
- Minimum buffer length `buf_len >= 512` (error `1`)
- `title` (`0x00..0x0B`): printable ASCII or NUL (error `2`)
- `game_code` (`0x0C..0x0F`): 4-byte alphanumeric (error `3`)
- `maker_code` (`0x10..0x11`): 2-byte alphanumeric (error `4`)
- `unit_code` (`0x12`) in `{0x00, 0x02, 0x03}` (error `5`)
- `device_capacity` (`0x14`) `<= 0x0C` (error `6`)
- `total_used_rom_size` (`0x80`): bit-31 clear, `>= 0x200` (error `7`)
- `rom_header_size` (`0x84`): bit-31 clear, in `[0x200, 0x4000]` (error `8`)
- ARM9 offset/size (`0x20`/`0x2C`): bit-31 clear, `>= 0x200`, `size > 0`, within `rom_size` (error `9`)
- ARM7 offset/size (`0x30`/`0x3C`): bit-31 clear, `>= 0x200`, `size > 0`, within `rom_size` (error `10`)
- FNT offset/size (`0x40`/`0x44`): bit-31 clear, `>= 0x200`, within `rom_size` (error `11`)
- FAT offset/size (`0x48`/`0x4C`): bit-31 clear, `>= 0x200`, within `rom_size` (error `12`)
- CRC-16/MODBUS over `0x000..0x15D` matching LE16 at `0x15E..0x15F` (error `13`)

## ABI (Region 0, 4096 i32 LE words)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[64..]=bytes` (1 byte per i32 slot)
- Output: `[0]=1313092420` (`"NDSD"`), `[1]=OK`, `[2]=ERR`, `[3]=VAL` (`crc16`), `[4]=PASS`, `[5]=TOTAL`

## Build & Verify
```sh
gs_driver_p3.elf --det-compile nds_rom_hdr_pure_gs_gate.gs nds_rom_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

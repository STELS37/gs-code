# nds-hdr-crc16-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for the Nintendo DS `.nds` 512-byte cartridge header (`0x000..0x1FF`), ARM9/ARM7 bounds, and CRC-16-MODBUS checksums (`poly 0xA001`, `init 0xFFFF`).

- Title (`0x00..0x0B`), Game Code (`0x0C..0x0F`), Maker Code (`0x10..0x11`)
- `unit_code` (`0x12` in `{0, 2, 3}`), `device_capacity` (`0x14 <= 15`)
- ARM9 (`0x20..0x2F`) & ARM7 (`0x30..0x3F`) non-zero bounds with bit-31 clear and `rom_offset >= 0x200`
- `header_size` (`0x84`) `>= 0x200` with upper 16 bits zero
- `logo_crc16` (`0x15C..0x15D`, CRC-16-MODBUS over `0xC0..0x15B`)
- `header_crc16` (`0x15E..0x15F`, CRC-16-MODBUS over `0x00..0x15D`)
- Gate ABI: `geo=8192,0,0,0,0,0,0,0 --region-result`, summary magic `1313097780` (`"NDH4"`) at `words[7936]`
- Self-tests: `44/44 PASS`
- Build: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`

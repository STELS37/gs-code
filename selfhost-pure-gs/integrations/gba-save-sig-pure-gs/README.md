# gba-save-sig-pure-gs

Standalone Pure-GS zero-libc static ELF64 scanner and alignment validator for Game Boy Advance backup media SDK signature tags:

- `EEPROM_Vnnn` (class 1)
- `SRAM_Vnnn`, `SRAM_F_Vnnn` (class 2)
- `FLASH_Vnnn`, `FLASH512_Vnnn` (class 3)
- `FLASH1M_Vnnn` (class 4)

Enforces 4-byte alignment (`off % 4 == 0`), 3 ASCII digit version (`'0'..'9'`), `0x00` padding to the next 4-byte boundary, unique/consistent save type classification, and no truncation.

- Gate ABI: `geo=8192,0,0,0,0,0,0,0 --region-result`, summary magic `1195524404` (`"GBA4"`) at `words[7936]`
- Self-tests: `44/44 PASS`
- Build: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`

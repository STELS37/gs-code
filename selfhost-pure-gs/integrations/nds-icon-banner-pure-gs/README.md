# nds-icon-banner-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for the Nintendo DS `icon.bin` / NDS banner header (`0x000..0x01F` + version-sized body) and CRC-16-MODBUS checksums (`poly 0xA001`, `init 0xFFFF`).

- Versions & exact sizes: `0x0001` (`0x0840`), `0x0002` (`0x0940`), `0x0003` (`0x0A40`), `0x0103` (`0x23C0`)
- Reserved padding: `0x0A..0x1F` must be all zero
- CRCs (incremental CRC-16-MODBUS):
  - `crc_0020_083f` at `0x02` (all versions)
  - `crc_0020_093f` at `0x04` (v2+)
  - `crc_0020_0a3f` at `0x06` (v3+)
  - `crc_1240_23bf` at `0x08` (v0x0103)
- Gate ABI: `geo=16384,0,0,0,0,0,0,0 --region-result`, summary magic `1313100596` (`"NDS4"`) at `words[15872]`
- Self-tests: `44/44 PASS`
- Build: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`

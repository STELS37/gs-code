# qlwa-sinclair-ql-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for the Sinclair QL QWA (`QLWA`) 512-byte filesystem map header (`0x00..0x1FF`).

- Header magic: exact 4-byte ASCII `"QLWA"` (`0x00..0x03`)
- Volume name: BE16 `name_len` (`1..20`) at `0x04..0x05`, 20-byte printable ASCII field at `0x06..0x19` (space/NUL padded)
- Geometry: BE16 `sectors_per_group` (`1..64`, power of 2), `sectors_per_track >= 1`, `sectors_per_cyl >= 1`, `total_groups` (`1..32767`), `free_groups <= total_groups`, `good_groups <= total_groups`, `map_sectors >= 1`
- Length check: exact 512 bytes (`raw_len == 512`)
- Gate ABI: `geo=8192,0,0,0,0,0,0,0 --region-result`, summary magic `1363957556` (`"QLW4"`) at `words[7936]`
- Self-tests: `46/46 PASS`
- Build: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`

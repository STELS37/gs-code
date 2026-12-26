# fdi-spectrum-disk-pure-gs

Pure-GS static zero-libc ELF64 validator for the ZX Spectrum `.fdi` (Full Disk Image) 14-byte header and track/sector descriptor table.

## Validated invariants
- Exact 3-byte ASCII magic `"FDI"` (`0x46 0x44 0x49`).
- `write_protect` in `{0, 1}`.
- LE16 `cylinders` in `1..85`, LE16 `sides` in `1..2`.
- LE16 `text_offset` (`>= 14`, `<= data_offset`), LE16 `data_offset` (`>= text_offset`, `<= buf_len`), and `14 + ext_hdr_len <= text_offset`.
- Flat single-loop `iterate()` walk of track and sector descriptors starting at `14 + ext_hdr_len`:
  - Track header bounds (`pos + 7 <= text_offset`), bit-31 safe LE32 `track_offset` check (`b3 < 128`, `track_offset <= buf_len - data_offset`), and `sector_count <= 26`.
  - Sector header bounds (`pos + 7 <= text_offset`), `size_code <= 6`, and overflow-free bounds check `data_offset + track_offset + sector_offset + (128 << size_code) <= buf_len`.

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `fdi_spectrum_disk_pure_gs_gate.elf` (`` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF / 2x build parity SHA-256: ``
- Self-tests: `44/44 PASS` (`MAGIC=0x46444930`, `DET_SUM=990`)
- 2x runtime parity SHA-256 (`env -i PATH=""`, 32,768 B stdout): ``

# g71-c128-disk-pure-gs

Pure-GS static zero-libc ELF64 validator for the Commodore 128 `.g71` (`GCR-1571`) 12-byte floppy disk image header and track/speed-zone offset tables.

## Validated invariants
- Exact 8-byte ASCII magic `"GCR-1571"`.
- `version == 0`.
- `num_tracks` in `1..168` (double-sided 1571 half-tracks).
- LE16 `max_track_size` in `128..16384`.
- Table length guard: `buf_len >= 12 + num_tracks * 8`.
- Flat single-loop `iterate()` walk over `0..num_tracks-1`:
  - `track_offset[i]` (LE32): bit-31 safe (`b3 < 128`), either `0` (absent) or `data_start <= off < buf_len`.
  - `speed_zone[i]` (LE32): bit-31 safe (`b3 < 128`), either `0..3` (constant zone) or `data_start <= sz < buf_len`.

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `g71_c128_disk_pure_gs_gate.elf` (`` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF / 2x build parity SHA-256: ``
- Self-tests: `44/44 PASS` (`MAGIC=0x47373130`, `DET_SUM=990`)
- 2x runtime parity SHA-256 (`env -i PATH=""`, 32,768 B stdout): ``

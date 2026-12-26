# hdx-x68k-hdd-pure-gs

Pure-GS static zero-libc ELF64 validator for the Sharp X68000 SASI/SCSI `.hdx` / Human68k (`"X68SCSI1"`) HDD header block and 15-entry partition table.

## Validated invariants
- Minimum block length `>= 256` bytes.
- Exact 8-byte ASCII signature `"X68SCSI1"`.
- BE16 `sector_size` in `{256, 512, 1024}`.
- BE32 `total_sectors >= 1` with bit-31 overflow guard (`b0 < 128`).
- Zero-filled 2-byte reserved field (`0x0E..0x0F`).
- Flat single-loop `iterate()` walk of up to 15 partition entries (16-byte stride at `0x10..0xFF`):
  - Printable ASCII / NUL 8-byte partition name.
  - BE32 `sector_count >= 1` with bit-31 overflow guard.
  - BE24 `start_sector` and `sector_count` fit strictly within `total_sectors`.
  - Pairwise non-overlap check across all active partitions (catching out-of-order overlaps without nested `iterate`).

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `hdx_x68k_hdd_pure_gs_gate.elf` (`` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF / 2x build parity SHA-256: ``
- Self-tests: `44/44 PASS` (`MAGIC=0x58363848`, `DET_SUM=990`)
- 2x runtime parity SHA-256 (`env -i PATH=""`, 32,768 B stdout): ``

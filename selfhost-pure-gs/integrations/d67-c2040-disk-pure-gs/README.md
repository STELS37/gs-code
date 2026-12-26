# d67-c2040-disk-pure-gs

Standalone pure-GS zero-libc static ELF64 parser and security validator for Commodore 2040/3040 `.d67` 35-track disk image geometry and CBM DOS 1.0 track-18/sector-0 BAM/header blocks.

## Validated Layout (256-byte BAM/header block)
- Optional full-image size check: `176640` (`690 * 256`) or `177330` (`690 * 257`, with error map)
- `0x00..0x03`: `first_dir_track == 18`, `first_dir_sector == 1`, `dos_version == 0x41` (`'A'`), `unused_03 == 0x00`
- `0x04..0x8F`: 35 BAM track entries (`free_sectors <= 21`)
- `0x90..0x9F`: 16-byte `disk_name` (printable ASCII or `0xA0`)
- `0xA0..0xAA`: `0xA0` fillers, 2-byte `disk_id`, `dos_type == "2A"`

## Self-Test Gate
- Binary: `d67_c2040_disk_pure_gs_gate.elf` (` B`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- Vectors: `44/44 PASS` — `(1, 44, 44, 0, 16, 14, 14, 0x44363731)`
  - Group A (16): framing, full-image sizes, dir link, DOS version, `unused_03`
  - Group B (14): BAM 35-track `free_sectors <= 21` & `disk_name`
  - Group C (14): `0xA0` fillers, `disk_id`, `dos_type == "2A"`
- 2-run SHA-256 parity (`env -i PATH=""`): ``

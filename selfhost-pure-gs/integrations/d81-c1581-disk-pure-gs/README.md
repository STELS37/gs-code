# d81-c1581-disk-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Commodore 1581 `.d81` header sector `40/0` (256 bytes) and optional BAM sector `40/1` (256 bytes).

## Checks
- Header sector `40/0`: `next_track == 40`, `next_sector == 3`, `dos_version == 0x44` (`'D'`), `reserved_zero == 0x00`, `0xA0` fillers at `0x14..0x15`, `0x18`, `0x1B..0x1C`, DOS type `"3D"` at `0x19..0x1A`.
- Optional BAM sector `40/1`: `dos_version == 0x44`, `complement == 0xBB`, and flat iterative check across 40 track BAM entries enforcing `free_count <= 40`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  d81_c1581_disk_pure_gs_gate.gs d81_c1581_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

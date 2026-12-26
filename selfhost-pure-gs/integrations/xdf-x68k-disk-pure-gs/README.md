# xdf-x68k-disk-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Sharp X68000 `.xdf` Human68k FAT12 BPB boot sectors.

## Checks
- Minimum boot-sector length (`>= 512` bytes).
- Jump/marker byte at `0x00` (`0x60`, `0xEB`, or `0xE9`).
- 8-byte printable ASCII OEM string (`0x03..0x0A`).
- BE16 `bytes_per_sector` (`1024` or `512`), `sectors_per_cluster` (power of 2 in `1..8`), `reserved_sectors >= 1`, `num_fats` (`1..2`), `root_entries` (`16..512`), `total_sectors` (`1..2464`), `media_desc` (`0xFE`, `0xF9`, `0xF0`, `0xF8`), `sectors_per_fat >= 1`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  xdf_x68k_disk_pure_gs_gate.gs xdf_x68k_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

# d71-c128-disk-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for **Commodore 128 (`.d71`)** double-sided 1571 floppy image BAM headers (sector `18/0`) and geometry.

## Checks Enforced

- Full-image size allowlist: `349696` bytes (standard 70-track double-sided) or `351062` bytes (with 1366 error bytes), plus compact slice mode (`file_size == 0`, 256-byte BAM sector `18/0`).
- BAM sector `18/0` header:
  - `next_track == 18`, `next_sector == 1`
  - `dos_version == 0x41` (`'A'`)
  - `double_sided_flag == 0x80`
- 35 track BAM entries (tracks `1..35` at `0x04..0x8F`) plus side-1 free-count bytes (tracks `36..70` at `0xDD..0xFF`):
  - `0 <= free_count <= max_sectors_for_track(t)` (`21` for `1..17`, `19` for `18..24`, `18` for `25..30`, `17` for `31..35`)
  - Bitmap bytes bounded to `0..255`
- Metadata: 16-byte disk name (`0x90..0x9F`) and 2-byte disk ID (`0xA2..0xA3`) in printable ASCII `32..126` or `0xA0` padding; DOS type `0xA5..0xA6 == "2A"`.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/d71-c128-disk-pure-gs/d71_c128_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/d71-c128-disk-pure-gs/d71_c128_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/d71-c128-disk-pure-gs/d71_c128_disk_pure_gs_gate.elf > out.bin
```

- Binary: `d71_c128_disk_pure_gs_gate.elf` (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- ELF SHA-256: ``
- Output SHA-256 (2-run parity): ``
- Self-tests: `48/48 PASS` (`magic_tag=0x44373121` / `1144467745`, `all_ok=1`)

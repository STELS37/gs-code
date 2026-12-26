# `trd-zxspectrum-disk-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for **ZX Spectrum TR-DOS (`.trd`)** floppy image Track 0 Sector 8 disk info headers and 16-byte directory catalog entries.

## Validated Contract
- Track 0 Sector 8 info sector (256 bytes standalone or at offset `0x800` inside a Track 0 image):
  - `0x00`: end-of-catalog byte `0x00`.
  - `0xE1`: first free sector (`0..15`).
  - `0xE2`: first free track (`1..159`).
  - `0xE3`: disk type in `{0x16, 0x17, 0x18, 0x19}` (80DS / 40DS / 80SS / 40SS).
  - `0xE4`: `total_files <= 128`.
  - `0xE5..0xE6`: LE16 `free_sectors <= 2544`.
  - `0xE7`: TR-DOS ID signature byte `0x10`.
  - `0xF4`: `deleted_files <= total_files`.
  - `0xF5..0xFC`: 8-byte printable ASCII (`0x20..0x7E`) disk label.
- 16-byte directory catalog entry:
  - `0..7`: printable ASCII filename (or `0x00` end-of-catalog / `0x01` deleted).
  - `8`: extension in `{'B', 'C', 'D', '#'}`.
  - `13`: `sectors >= 1`.
  - `14`: `start_sector <= 15`.
  - `15`: `start_track <= 159`.
- 44/44 self-test vectors (`22` Group A + `22` Group B), strict linear single-use `s:ints`, flat single-level `iterate(...)`, zero recursion, no bit-31 signed `i32` shifts, no `std/` changes.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/trd-zxspectrum-disk-pure-gs/trd_zxspectrum_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/trd-zxspectrum-disk-pure-gs/trd_zxspectrum_disk_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Region summary at `s[16000..16006]`: `overall_ok=1`, `passed=44`, `total=44`, `first_fail=0`, `group_a_passed=22`, `group_b_ok=1`, `magic=0x545244` (`"TRD"`).

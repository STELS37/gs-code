# exfat-bpb-pure-gs

Standalone deterministic Pure-GS zero-libc Microsoft exFAT Main Boot Sector parser and security verifier.

## Artifacts
- `exfat_bpb_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no bit-31 signed shifts, no `std/` modifications).
- `exfat_bpb_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`17274` bytes, SHA-256 `3b7a6fe21ca1a8eb3b92b44b5fb2b46ed12baa3d6e09059a0cb8096344bc17c1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`).
- `SHA256SUMS` — checksums for `exfat_bpb_pure_gs_gate.gs`, `exfat_bpb_pure_gs_gate.elf`, and `README.md`.

## Security & Framing Checks (42/42 PASS)
- JumpBoot: exact `0xEB 0x76 0x90` at bytes `0..2` (`err=1`).
- OEM ID: exact `"EXFAT   "` at bytes `3..10` (`err=2`).
- MustBeZero: all 53 bytes at offsets `11..63` must be `0` (`err=3`).
- BootSignature: exact `0x55 0xAA` at bytes `510..511` (`err=4`).
- FileSystemRevision: exact LE16 `0x0100` at bytes `104..105` (`err=5`).
- `bytes_per_sector_shift`: `9..12` (`err=6`).
- `sectors_per_cluster_shift`: `<= 25 - bytes_per_sector_shift` (`err=7`).
- `number_of_fats`: `1` or `2` (`err=8`).
- `fat_offset >= 24` (`err=9`), `fat_length > 0` (`err=10`), anti-overflow `cluster_heap_offset >= fat_offset + number_of_fats * fat_length` (`err=11`).
- `cluster_count >= 1` (`err=12`), `2 <= first_cluster_of_root <= cluster_count + 1` (`err=13`).
- `volume_length >= cluster_heap_offset + cluster_count * (1 << spc_shift)` with anti-overflow division check (`err=14`).

## Verification
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/exfat-bpb-pure-gs/exfat_bpb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/exfat-bpb-pure-gs/exfat_bpb_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- `SUMMARY`: `(1, 42, 42, 0, 1, 1, 1, 1163413057)` (`0x45584641` = `"EXFA"`).
- `env -i PATH=""` 2-run output SHA-256 parity: `25f417cb32ccee1b9aea5ac7696b3319c68667f8c829c391311a2c5c81f6962d` (`PARITY=true`).

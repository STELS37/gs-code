# FAT32 Boot Sector / BPB Security Verifier (`fat32-bpb-pure-gs`)

Standalone deterministic Pure-GS zero-libc gate (`BL-051`) implementing strict validation of 512-byte FAT32 Boot Sector / BPB headers (`BS_jmpBoot`, `0xAA55` signature, `bytes_per_sector`, `sectors_per_cluster`, `reserved_sectors`, `num_fats`, `total_sectors32`, `fat_size32`, `ext_flags`, `fs_version`, `root_cluster`, `fs_info`, `backup_boot_sector`, `media`, `boot_sig`, printable `volume_label`, exact `"FAT32   "` `fs_type`, and anti-DoS overflow guards).

## Files
- `fat32_bpb_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (`geo=4096`, no recursion, no nested `iterate`)
- `fat32_bpb_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums for all artifacts

## ABI (`geo=4096`)
- Input: `s[2048] = 1178686515` (`"FAT3"`), `s[2049] = op` (`1=validate 512B BPB`, `99=selftest`), `s[2050] = len` (`512`), `s[2064..2575] = raw bytes`
- Output: `s[0]=magic`, `s[1]=ok`, `s[2]=err`, `s[3]=val` (`bytes_per_sector`), `s[4]=pass`, `s[5]=total`

## Verification
- `DET=true` across 2 independent `gs_driver_p3.elf --det-compile` builds
- `env -i PATH=""` selftest: `44/44 PASS` with 2-run SHA-256 parity

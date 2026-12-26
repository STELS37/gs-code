# NTFS Volume Boot Record (VBR / BPB) Security Verifier (`ntfs-vbr-pure-gs`)

Standalone deterministic Pure-GS zero-libc gate (`BL-051`) implementing strict validation of 512-byte NTFS Volume Boot Records (`jmpBoot`, exact `"NTFS    "` OEM ID, `0xAA55` signature, `bytes_per_sector`, `sectors_per_cluster` power-of-2 / negative shift, zeroed legacy FAT fields, `media_descriptor == 0xF8`, `total_sectors` anti-DoS cap, `MFT`/`MFTMirr` LCN bounds & distinctness, and signed `clusters_per_file_record_segment` / `clusters_per_index_block` sanity).

## Files
- `ntfs_vbr_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (`geo=4096`, no recursion, no nested `iterate`)
- `ntfs_vbr_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums for all artifacts

## ABI (`geo=4096`)
- Input: `s[2048] = 1314145875` (`"NTFS"`), `s[2049] = op` (`1=validate 512B VBR`, `99=selftest`), `s[2050] = len` (`512`), `s[2064..2575] = raw bytes`
- Output: `s[0]=magic`, `s[1]=ok`, `s[2]=err`, `s[3]=val` (`bytes_per_sector`), `s[4]=pass`, `s[5]=total`

## Verification
- `DET=true` across 2 independent `gs_driver_p3.elf --det-compile` builds
- `env -i PATH=""` selftest: `44/44 PASS` with 2-run SHA-256 parity

# Bethesda Softworks Archive (`.bsa`) Header Pure-GS Guard (`BL-051`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for **Bethesda Softworks Archive (`.bsa` v103/v104/v105)** 36-byte headers.

## Checks Covered (43/43)
- `buf_len >= 36` framing guard & exact 4-byte magic `"BSA\x00"` (`42 53 41 00`)
- LE32 `version` in `{103, 104, 105}` & `offset == 36`
- `archive_flags` mask allowlist (`0x07FF`, rejects unknown high bits and bit-31)
- Anti-bomb bounds: `folder_count` in `[1, 4096]`, `file_count` in `[1, 65536]`
- `total_folder_name_len` (`<= 1 MiB`), `total_file_name_len` (`<= 16 MiB`), `file_flags` (`<= 0xFFFF`), bit-31 signed guards
- Folder descriptor table bounds (`16B` for v103/v104, `24B` for v105): `36 + folder_count * rec_size <= buf_len`
- All error codes `0..11` covered by 25 positive + 18 negative security checks.

## Files
- `bsa_bethesda_hdr_pure_gs_gate.gs` — strict linear `s:ints` source
- `bsa_bethesda_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`--det-compile`)
- `SHA256SUMS` — artifact checksums

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bsa-bethesda-hdr-pure-gs/bsa_bethesda_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bsa-bethesda-hdr-pure-gs/bsa_bethesda_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

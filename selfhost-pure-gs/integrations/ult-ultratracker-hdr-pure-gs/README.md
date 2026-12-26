# UltraTracker (`.ult`) Module Header Pure-GS Guard (`BL-051`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for **UltraTracker (`.ult`)** module headers (`V001..V004`).

## Checks Covered (43/43)
- `buf_len >= 49` framing guard
- Exact 14-byte ASCII prefix `"MAS_UTrack_V00"` + version byte `'1'..'4'`
- 32-byte song title printable ASCII / NUL guard
- `song_text_lines <= 16` anti-bomb cap & `48 + song_text_lines * 32 + 1 <= buf_len` bounds
- `num_samples <= 64` anti-bomb cap & `sample_pos + num_samples * entry_size <= buf_len` (`64B` for V001..V003, `66B` for V004)
- Flat iterative sample descriptor validator (no nested `iterate`, no recursion): printable ASCII / NUL sample name (32B) and bit-31 signed guard on length/loop fields
- Optional order table & channel count validation (`num_channels <= 32`) when trailer is present
- All error codes `0..11` covered by 28 positive + 15 negative security checks.

## Files
- `ult_ultratracker_hdr_pure_gs_gate.gs` — strict linear `s:ints` source
- `ult_ultratracker_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`--det-compile`)
- `SHA256SUMS` — artifact checksums

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ult-ultratracker-hdr-pure-gs/ult_ultratracker_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ult-ultratracker-hdr-pure-gs/ult_ultratracker_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

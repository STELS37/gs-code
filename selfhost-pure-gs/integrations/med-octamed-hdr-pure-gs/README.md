# Amiga OctaMED (`.med`/`.mmd`) Header Guard (Pure-GS Zero-Libc)

Deterministic standalone Pure-GS zero-libc strict parser and security verifier for the Amiga OctaMED 52-byte big-endian header (`MMD0`..`MMD3`).

## Verified Checks (`48/48 PASS`)
- Framing: `buf_len >= 52`, exact 4-byte ASCII magic in `{"MMD0","MMD1","MMD2","MMD3"}`, BE32 `modlen == buf_len` (bit-31 rejected).
- Offsets: `song_offset >= 52 && song_offset < buf_len`; optional `blockarr_offset`, `smplarr_offset`, `expdata_offset` either `0` or in `[52, buf_len)` (bit-31 rejected).
- Bounds: `pstate <= 3`, `pblock <= 255`, `pline <= 255`, `extra_songs <= 64`.
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), compiled deterministically with `gs_driver_p3.elf --det-compile`.

## Artifacts
- `med_octamed_hdr_pure_gs_gate.gs`
- `med_octamed_hdr_pure_gs_gate.elf` (`` B, SHA-256 ``)
- `SHA256SUMS`

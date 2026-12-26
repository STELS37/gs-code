# id Software Quake 1 Sprite (`.spr`) Header Guard (Pure-GS Zero-Libc)

Deterministic standalone Pure-GS zero-libc strict parser and security verifier for the Quake 1 `.spr` 36-byte little-endian header and single-frame descriptors.

## Verified Checks (`48/48 PASS`)
- Framing: `buf_len >= 36`, exact 4-byte ASCII magic `"IDSP"`, LE32 `version == 1`, `type` in `0..4`, `1 <= width <= 4096`, `1 <= height <= 4096`, `1 <= numframes <= 256`, `synctype` in `{0, 1}` (bit-31 rejected).
- Frame walk: `ftype == 0`, `1 <= f_width <= width`, `1 <= f_height <= height`, `pos + 20 + f_width * f_height <= buf_len`, bit-31 rejected.
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), compiled deterministically with `gs_driver_p3.elf --det-compile`.

## Artifacts
- `spr_quake_hdr_pure_gs_gate.gs`
- `spr_quake_hdr_pure_gs_gate.elf` (`` B, SHA-256 ``)
- `SHA256SUMS`

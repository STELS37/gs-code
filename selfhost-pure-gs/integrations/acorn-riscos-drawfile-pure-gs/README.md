# Acorn RISC OS DrawFile Guard (Pure-GS Zero-Libc)

Deterministic standalone Pure-GS zero-libc validator for the Acorn RISC OS DrawFile `"Draw"` 40-byte little-endian header and object stream.

## Verified Checks (`44/44 PASS`)
- **Header (`0x00..0x27`):** exact 4-byte ASCII magic `"Draw"`, LE32 `major_version == 201`, LE32 `minor_version == 0`, 12-byte printable ASCII `creator_id` (`0x20..0x7E`), and signed LE32 bounding box (`max_x >= min_x`, `max_y >= min_y`) compared without bit-31 shifts.
- **Object stream (`offset >= 40`):** flat walk verifying LE32 `obj_type` in `{0, 1, 2, 5, 6, 7, 11, 12, 13}`, LE32 `obj_size >= 8 && obj_size % 4 == 0`, and exact `offset + obj_size <= buf_len` termination (`offset == buf_len`).
- **Build & runtime:** static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true` via `gs_driver_p3.elf --det-compile`, 2x reproducible build & runtime SHA-256 parity under `env -i PATH=""`.

## Artifacts
- `acorn_riscos_drawfile_pure_gs_gate.gs`
- `acorn_riscos_drawfile_pure_gs_gate.elf` (`17338` B, SHA-256 `7ec5079ac81ae13e47b258622a9b0fd8b345ddf1936cab8b16c98838a64128af`)
- Runtime output SHA-256: `dba80aa72db8e68ed1ebd4267d485b70111269c0adc76e696aab74f14811a16b`
- `SHA256SUMS`

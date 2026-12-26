# Atari ST (`.ym` YM5!/YM6!) Header Guard (Pure-GS Zero-Libc)

Deterministic standalone Pure-GS zero-libc strict parser and security verifier for the Atari ST YM2149 `.ym` (`YM5!`/`YM6!`) 34-byte big-endian header and metadata strings.

## Verified Checks (`48/48 PASS`)
- Framing: `buf_len >= 34`, exact 4-byte ASCII magic `"YM5!"`/`"YM6!"`, 8-byte check string `"LeOnArD!"`, BE32 `frame_count` (`1..16384`, bit-31 rejected), BE16 `digidrum_count <= 64`, BE32 `master_clock` (`1000000..4000000`, bit-31 rejected), BE16 `player_freq` (`1..200`), BE32 `loop_frame < frame_count` (bit-31 rejected), BE16 `future_data == 0`.
- Metadata & data fit: three bounded NUL-terminated printable ASCII strings (`title`, `author`, `comment`) followed by `frame_count * 16` bytes fitting within `buf_len`.
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), compiled deterministically with `gs_driver_p3.elf --det-compile`.

## Artifacts
- `ym_atarist_hdr_pure_gs_gate.gs`
- `ym_atarist_hdr_pure_gs_gate.elf` (`` B, SHA-256 ``)
- `SHA256SUMS`

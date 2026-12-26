# SNES SPC700 (`.spc`) Header & ID666 Guard (Pure-GS Zero-Libc)

Deterministic standalone Pure-GS zero-libc strict parser and security verifier for the SNES SPC700 `.spc` 256-byte sound file header and ID666 metadata block.

## Verified Checks (`48/48 PASS`)
- Framing: `buf_len >= 256`, exact 33-byte ASCII magic `"SNES-SPC700 Sound File Data v0.30"`, `0x1A/0x1A` terminator, ID666 presence flag (`26`/`27`), version minor `30`, CPU registers `PC/A/X/Y/PSW/SP` bounds.
- ID666 validation (when byte `0x23 == 26`): song title, game title, dumper name, comments, dump date, fade delay/length ASCII digits, artist name, default channel disables (`0`/`1`), and emulator ID (`0..6` or `'0'..'6'`).
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), compiled deterministically with `gs_driver_p3.elf --det-compile`.

## Artifacts
- `spc_snes_hdr_pure_gs_gate.gs`
- `spc_snes_hdr_pure_gs_gate.elf` (`` B, SHA-256 ``)
- `SHA256SUMS`

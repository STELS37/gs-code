# MIDI SMF Pure-GS Zero-Libc Guard (`midi-smf-pure-gs`)

Standalone deterministic Pure-GS zero-libc Standard MIDI File (SMF) parser and security verifier gate (`midi_smf_pure_gs_gate.{gs,elf}`), compiled with `gs_driver_p3.elf --det-compile`.

## Coverage
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate(...)`, single-use bindings extracted into compact `__l_*` helpers, no signed `i32` bit-31 shifts.
- **G1 (Header & Chunk Framing, 14 tests)**: exact `"MThd"` magic, BE32 length `== 6` (rejecting bit-31 overflow), format `0..2`, `format == 0 => ntrks == 1`, `1 <= ntrks <= 16`, non-zero PPQN / SMPTE division, `"MTrk"` magic.
- **G2 (VLQ, Events, Running Status, Meta/SysEx, EOT, 14 tests)**: canonical 1..4-byte MIDI VLQ decoder (rejecting overlong leading `0x80` and 5-byte overflow), Note-On/Off, Program Change, Channel Pressure, running status propagation and reset on Meta/SysEx, Meta Tempo, SysEx, mandatory End-of-Track (`0xFF 0x2F 0x00`) with zero length and no trailing intra-chunk events, unsupported system status rejection.
- **G3 (Anti-DoS Caps, Truncation & Boundary, 14 tests)**: max 16 tracks, max 64 events per track (rejecting 65), trailing garbage after last chunk, truncated `MTrk` header/body, `MTrk` length `< 3` and bit-31 set, truncated Meta/SysEx lengths, invalid Meta type `>= 0x80`, high-bit data bytes, truncated Channel Voice event.

## Verification
- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`DET=true`)
- 2-run SHA-256 parity under `env -i PATH=""` (`42/42 PASS`)
- `sha256sum -c SHA256SUMS`

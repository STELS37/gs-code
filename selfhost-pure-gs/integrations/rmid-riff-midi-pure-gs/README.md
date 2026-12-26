# Pure-GS Zero-Libc Microsoft RIFF MIDI (`.rmi`) Verifier

Autonomous deterministic Pure-GS zero-libc security verifier gate for Microsoft RIFF MIDI (`.rmi`) containers under `selfhost-pure-gs/integrations/rmid-riff-midi-pure-gs/`.

## Scope
- **RIFF / `RMID` framing**: `len >= 12`, exact `"RIFF"` magic, LE32 `riff_size` with bit-31 signed-overflow guard and exact `8 + riff_size == buf_len`, exact `"RMID"` form type, printable ASCII 4CC chunk IDs, even-byte chunk padding (`size + (size & 1)`), chunk count cap (`<= 16`), optional `"LIST" "INFO"` metadata (`size >= 4`), rejection of truncation, trailing garbage, and overflow.
- **Embedded MIDI guards**: mandatory unique `"data"` chunk (`size >= 14`), embedded `"MThd"` magic at offset 0 of `"data"`, BE32 `hdr_len == 6` (bit-31 guard), BE16 `format` in `{0, 1, 2}`, `1 <= tracks <= 64` (for format 0 requires `tracks == 1`), `division > 0`, rejection of duplicate/missing `"data"`.
- **Implementation**: strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings), zero libc / zero dynamic linking (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), built with `gs_driver_p3.elf --det-compile --geo 8192,0,0 --region-result`.

## Verification Summary
- Binary: `rmid_riff_midi_pure_gs_gate.elf` (` B`, SHA-256 ``, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Checks: `44/44 PASS` (summary at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x524D4944)`)
- 2-run SHA-256 stdout parity under `env -i PATH=""`: ``

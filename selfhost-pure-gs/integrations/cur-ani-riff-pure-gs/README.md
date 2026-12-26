# Pure-GS Zero-Libc Microsoft Animated Cursor (`.ani`) RIFF Verifier

Autonomous deterministic Pure-GS zero-libc security verifier gate for Microsoft Animated Cursor (`.ani`) RIFF containers under `selfhost-pure-gs/integrations/cur-ani-riff-pure-gs/`.

## Scope
- **RIFF / `ACON` framing**: `len >= 12`, exact `"RIFF"` magic, LE32 `riff_size` with bit-31 signed-overflow guard and exact `8 + riff_size == buf_len`, exact `"ACON"` form type, printable ASCII 4-byte chunk IDs, even-byte chunk padding (`size + (size & 1)`), chunk count cap (`<= 24`), rejection of truncation, trailing garbage, and OOB sizes.
- **`anih` & anti-bomb guards**: mandatory unique `"anih"` chunk (`chunk_size == 36`, `cbSize == 36`, `1 <= nFrames <= 64`, `1 <= nSteps <= 256`, `jifRate >= 1`, `fl <= 3` reserved-bit mask), duplicate/missing `"anih"` rejection.
- **Optional `"rate"`, `"seq "`, `"LIST"` guards**: duplicate rejection, exact `size == nSteps * 4`, `seq[]` index bounds (`< nFrames`, bit-31 overflow guard), `"LIST"` minimum size `>= 4`.
- **Implementation**: strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings), zero libc / zero dynamic linking (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), built with `gs_driver_p3.elf --det-compile --geo 8192,0,0 --region-result`.

## Verification Summary
- Binary: `cur_ani_riff_pure_gs_gate.elf` (` B`, SHA-256 ``, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Checks: `44/44 PASS` (summary at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x41434F4E)`)
- 2-run SHA-256 stdout parity under `env -i PATH=""`: ``

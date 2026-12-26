# sf2-soundfont-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for Creative SoundFont 2 (`.sf2`) RIFF containers.

## Verification Scope
- 12-byte RIFF framing: `buf_len >= 12`, `"RIFF"` magic, LE32 `riff_size` exact match (`8 + riff_size == buf_len`), `"sfbk"` form type, negative/high-bit size rejection.
- Exact ordered 3 top-level `"LIST"` chunks: `"INFO"`, `"sdta"`, `"pdta"` with even-byte RIFF padding (`sz + (sz & 1)`), truncation, trailing garbage, overflow, and order/duplicate guards.
- `"INFO"` subchunks: count cap `<= 16`, mandatory unique `"ifil"` (`size == 4`, `major == 2`, `minor <= 99`), optional unique printable ASCII `"INAM"` (`0x20..0x7E`, trailing NUL terminator, no non-zero after NUL).
- `"sdta"` subchunks: count cap `<= 16`, exact bounds, unique `"smpl"` with even byte size when present.
- `"pdta"` subchunks: non-empty list (`lsz > 4`), count cap `<= 16`, exact bounds ending at `buf_len`.

## Build & Gate
- Source: `sf2_soundfont_pure_gs_gate.gs`
- Binary: `sf2_soundfont_pure_gs_gate.elf` (ELF64 static, zero-libc, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile sf2_soundfont_pure_gs_gate.gs sf2_soundfont_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output header: `s[0]=0x5346424B` (`"SFBK"` / `1397113419`), `s[1]=42`, `s[2]=42`, `s[3]=1` (`42/42 PASS`).

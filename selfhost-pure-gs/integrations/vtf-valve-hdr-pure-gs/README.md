# vtf-valve-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc parser and security verifier for **Valve Texture Format (VTF v7.0–v7.5)** headers.

## Enforced Checks
- Framing & truncation: `buf_len >= 64` (`>= 65` for v7.2+, `>= 80` for v7.3+)
- Magic: exact 4-byte `"VTF\0"` (`56 54 46 00`)
- Version: LE32 `version[0] == 7`, `version[1]` in `0..5`
- Header size: LE32 aligned to 16, `>= 64` (`>= 65` for v7.2, `>= 80` for v7.3+), `<= buf_len`, zero upper-word overflow
- Dimensions: `width`/`height` in `[1, 4096]` and power-of-two (anti-bomb)
- Frames: `frames` in `[1, 256]`, `first_frame < frames`
- High-res image format: enum `0..27` or `-1` (`0xFFFFFFFF` none) without bit-31 signed shifts
- Mipmap count: `[1, 13]`
- Depth (v7.2+): `[1, 64]`

## Verification
- Strict single-use linear `s:ints` (no recursion, no nested `iterate`, no `record` keyword)
- Compiled with `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`, `zero_libc=1`)
- Run under `env -i PATH=""` with 8-byte LE `8192` header + `32768` zero bytes on stdin
- `45/45` checks passing (12 positive, 33 negative), summary magic `0x56544637` (`"VTF7"`)

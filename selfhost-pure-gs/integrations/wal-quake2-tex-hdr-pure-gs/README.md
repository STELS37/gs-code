# Quake II WAL Texture Header Security Verifier (Pure-GS zero-libc)

Task: `GS-CODE-PURE-GS-WAL-QUAKE2-TEX-HDR-GUARD-CLOSURE`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for the id Software Quake II `.wal` miptex 100-byte little-endian texture header.

## Files
- `wal_quake2_tex_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, avoids reserved keyword `record`).
- `wal_quake2_tex_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `19466` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- Framing: requires `buf_len >= 100`, non-empty 32-byte printable ASCII NUL-padded `name` (no control bytes, no garbage after first NUL), printable ASCII NUL-padded 32-byte `animname` (empty allowed).
- Dimension bounds: `width` and `height` in `[16, 4096]`, exact multiples of `16`, bit-31 overflows rejected.
- Mipmap & offset guards: rejects bit-31 offsets, requires `offsets[0] >= 100`, strictly monotonic `offsets[0] < offsets[1] < offsets[2] < offsets[3]`, and verifies every mipmap level `(w >> i) * (h >> i)` fits before the next offset / `buf_len`.
- Result ABI (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x57414C32)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: `bdf4c84eadc1df426d18e7c2f9b3d56621229effc2dc674f9b25d57915b8ac03`

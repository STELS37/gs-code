# Quake II MD2 Header Security Verifier (Pure-GS zero-libc)

Task: `GS-CODE-PURE-GS-MD2-QUAKE2-HDR-GUARD-CLOSURE`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for the id Software Quake II MD2 68-byte little-endian model header.

## Files
- `md2_quake2_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, avoids reserved keyword `record`).
- `md2_quake2_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `16810` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- Framing: requires `buf_len >= 68`, exact ASCII magic `"IDP2"` (`0x49 0x44 0x50 0x32`), LE32 `version == 8`.
- Dimension & count caps: `1 <= skinwidth <= 4096`, `1 <= skinheight <= 4096`, `num_skins <= 32`, `3 <= num_xyz <= 2048`, `1 <= num_tris <= 4096`, `1 <= num_frames <= 1024`, non-negative `num_st` / `num_glcmds` (bit-31 rejected).
- Security & bounds guards: requires `framesize == 40 + num_xyz * 4`, monotonic offsets `68 <= ofs_skins <= ofs_st <= ofs_tris <= ofs_frames <= ofs_glcmds <= ofs_end <= buf_len`, and rejects bit-31 overflows on all lengths and offsets.
- Result ABI (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x49445032)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: `015a2cf5367f6e77e140224c5dd06d5bb81b7920e5c27a66a36c0206b78b2dea`

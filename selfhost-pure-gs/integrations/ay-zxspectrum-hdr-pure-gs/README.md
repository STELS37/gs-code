# ZX Spectrum / Amstrad CPC AY (`ZXAYEMUL`) Header Security Verifier (Pure-GS zero-libc)

Task: `ay-zxspectrum-hdr-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for the 20-byte big-endian `ZXAYEMUL` `.ay` sound file header and song descriptor table.

## Files
- `ay_zxspectrum_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, avoids reserved keyword `record`).
- `ay_zxspectrum_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `17466` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- Framing: requires `buf_len >= 20`, exact 8-byte ASCII magic `"ZXAYEMUL"`, `file_version <= 3`, `player_version <= 3`.
- Relative pointer bounds (signed BE16): checks `special_player` (when non-zero), `author_str`, `misc_str`, and `songs_structure_offset` resolve strictly within `[20, buf_len)`.
- Song table & string guards: requires `num_songs <= 63` (1..64 songs), `first_song <= num_songs`, `songs_ptr + (num_songs + 1) * 4 <= buf_len`, and NUL-terminated `author_str` / `misc_str` before `buf_len`.
- Result ABI (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x5A584159)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: `412471da0c86c94a0a27efac46daf11cd59e33095f12b1c8b4f657e0d3c0c29b`

# Nintendo 64 `.z64` ROM Header Security Verifier (Pure-GS zero-libc)

Task: `n64-z64-rom-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for the 64-byte big-endian Nintendo 64 `.z64` ROM header.

## Files
- `n64_z64_rom_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, avoids reserved keyword `record`).
- `n64_z64_rom_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `17130` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- Magic detection: requires big-endian `.z64` `80 37 12 40`; distinctly rejects byte-swapped `.v64` (`37 80 40 12`), little-endian `.n64` (`40 12 37 80`), and other magics.
- Boot address guard (byte-level, zero bit-31 shifts): rejects `0x00000000` and enforces KSEG0 (`0x80000000..0x807FFFFF`) or KSEG1 (`0xA0000000..0xA07FFFFF`).
- Integrity & metadata: reserved zero checks on `0x18..0x1F` and `0x34..0x3A`, 20-byte printable ASCII internal name (`0x20..0x33`), 3-byte printable ASCII cartridge ID (`0x3B..0x3D`), region code allowlist `{E,J,P,D,F,U,A}`.
- Result ABI (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x4E36345A)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: `06c904f56266bc1648edabbb7a6462269e8db2eeb3afbc1a185812713ffa8ba7`

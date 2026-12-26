# Atari 7800 `.a78` Header Security Verifier (Pure-GS zero-libc)

Task: `a78-atari7800-hdr-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for the 128-byte Atari 7800 `.a78` cartridge header.

## Files
- `a78_atari7800_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, avoids reserved keyword `record`).
- `a78_atari7800_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `19594` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- Framing & signatures: requires `buf_len >= 128`, `version` in `{1, 2, 3, 4}`, exact 16-byte signature `"ATARI7800       "` (`0x01..0x10`), and exact 28-byte footer `"ACTUAL CART DATA STARTS HERE"` (`0x64..0x7F`).
- Title & hardware metadata: 32-byte printable ASCII/NUL title (`0x11..0x30`), `controller1 <= 12`, `controller2 <= 12`, `tv_type` in `{0, 1}`, `save_device <= 3`.
- ROM size guard: rejects bit-31 overflow, enforces `rom_size >= 4096`, and requires `rom_size == buf_len - 128` when full ROM payload is present (`buf_len > 128`).
- Result ABI (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x41373848)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: `c0c2da8151b33124fa78954365ee0d23f9965368c9717739c84455c16d2c425c`

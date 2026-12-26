# Commodore 64 D64 BAM Header Security Verifier (Pure-GS zero-libc)

Task: `d64-c64-disk-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for the 256-byte C64 1541 `.d64` BAM sector (track 18, sector 0).

## Files
- `d64_c64_disk_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, avoids reserved keyword `record`).
- `d64_c64_disk_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `16698` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- Framing: requires `buf_len >= 256`, first directory track `== 18`, first directory sector in `[1, 18]`, DOS version in `{'A' (0x41), 0x00}`, unused byte `0x00`.
- BAM zone bounds (35 tracks × 4 bytes at `4..143`): validates free sectors `<= max_sectors_for_track` (21 for tracks 1..17, 19 for 18..24, 18 for 25..30, 17 for 31..35) and accumulates total free sectors (baseline 683).
- Metadata: 16-byte disk name (`0x20..0x7E` or `0xA0` padding) and DOS type (`"2A"` or `0x0000`).
- Result ABI (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x44363442)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: `12eabc0903c94260981d933fd83560164388233eb55e471185b8924d35a213c4`

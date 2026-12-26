# Dolphin `.gcz` Disc Image Header Security Verifier (Pure-GS zero-libc)

Task: `gcz-dolphin-hdr-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for the 32-byte little-endian Dolphin GameCube/Wii `.gcz` compressed disc image header.

## Files
- `gcz_dolphin_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, avoids reserved keyword `record`).
- `gcz_dolphin_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `15802` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- Framing & magic: requires `buf_len >= 32`, byte-exact LE32 magic `0xB10BC001` (`01 C0 0B B1`), `sub_type` in `{0, 1}`.
- Size & block guards: LE64 `comp_data_size` and `data_size` (upper 32 bits `== 0`, lower 32 bits `>= 1`, bit-31 rejected), `block_size` power-of-2 allowlist `4096..131072`, `num_blocks` in `[1, 16384]`.
- Table bounds mode: when enabled, enforces `32 + num_blocks * 12 <= buf_len`.
- Result ABI (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x47435A48)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: `fca397d68300140a4c86f5a7a3e1db55a748ae3a2bb29349415da8e769bf292e`

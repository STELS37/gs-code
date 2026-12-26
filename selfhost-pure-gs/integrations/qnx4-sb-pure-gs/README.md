# QNX4 Superblock & Root/Child Directory Entry Security Verifier (Pure-GS zero-libc)

Task: `GS-CODE-PURE-GS-QNX4-SB-GUARD-CLOSURE`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for QNX4 filesystem 512-byte sectors (root directory entry at slot 0 and child 64-byte directory entries at slots `1..7`).

## Files
- `qnx4_sb_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, avoids reserved keyword `record`).
- `qnx4_sb_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `20858` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- Sector framing: rejects `buf_len < 512` (`0`, `63`, `511`); accepts `>= 512` (`512`, `1024`).
- Root entry (`slot 0`): requires `di_fname == "/"` NUL-padded (`16 B`), `di_size >= 64 && di_size % 64 == 0`, `xtnt_blk >= 1`, `1 <= di_num_xtnts <= 3`, `di_status == 0x03`, `(di_mode & 0xF000) == 0x4000`, and rejects bit-31 overflows in `di_size`, `xtnt_blk`, `xtnt_size`.
- Child entries (`slots 1..7`): rejects `QNX4_FILE_LINK` (`0x04`), empty/control/slash/post-NUL-garbage filenames, bit-31 overflows in `di_size`/`xtnt_blk`/`xtnt_size`, and `di_num_xtnts > 3`; counts used entries accurately (`0`, `1`, `3`).
- Result ABI (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x514E5834)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: `d98b2cb17028dfb1bd5523b4b3ae3889121ad7e0e9fe6861236cfd1258c2a8c6`

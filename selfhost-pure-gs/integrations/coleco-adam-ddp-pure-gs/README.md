# Coleco Adam `.ddp` Digital Data Pack EOS Directory Validator (Pure-GS zero-libc)

Task: `GS-CODE-PURE-GS-COLECO-ADAM-DDP-GUARD-CLOSURE`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for Coleco Adam `.ddp` 1024-byte EOS directory block descriptors (sliced header `>= 64` bytes) and 20-byte EOS directory entries.

## Files
- `coleco_adam_ddp_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, flat `iterate()`, zero nested `iterate`, no bit-31 signed `i32` shifts, avoids reserved keyword `record`).
- `coleco_adam_ddp_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- **Header descriptor (`0..63`)**: requires `buf_len >= 64`, 11-byte printable ASCII volume label with non-space leading byte, `1 <= dir_blocks <= 64`, `1 <= max_files <= 48`, and `total_blocks == 0 || total_blocks >= dir_blocks`.
- **Slice framing**: rejects partial directory entry slices (`(buf_len - 64) % 20 != 0`); allows exact `64`-byte header slices and `64 + N * 20` slices up to `1024` bytes.
- **EOS directory entries (`20 B` each, flat iterative walk)**: skips empty (`0x00`) and deleted (`0xE5`) slots; validates 11-byte printable ASCII filename (non-space leading byte), non-zero `file_type`, `blocks_alloc >= 1`, `first_block >= 1`, `blocks_used <= blocks_alloc`, volume extent `first_block + blocks_alloc <= total_blocks` (when specified), and `file_size_lo == 0` when `blocks_used == 0`.
- **Result ABI** (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x4144414D)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: ``

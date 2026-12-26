# psx-psf2-fs-pure-gs

Pure-GS static zero-libc ELF64 validator for the PlayStation 2 `.psf2` (PSF2) virtual filesystem archive root directory header and 48-byte entry table.

## Validated invariants
- Header length `>= 4` bytes, LE32 `num_entries` in `1..256` (bit-31 safe).
- Directory table guard: `buf_len >= 4 + num_entries * 48`.
- Flat single-loop `iterate()` walk over 48-byte entries:
  - 36-byte NUL-padded printable ASCII filename (non-empty, strict trailing NUL padding, rejects `/`, `\`, and `..` path traversal).
  - LE32 `offset` (bit-31 safe, strictly `< buf_len`).
  - LE32 `uncompressed_size` (bit-31 safe).
  - LE32 `block_size` (bit-31 safe, either `0` for subdir or exact power of 2).

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `psx_psf2_fs_pure_gs_gate.elf` (`` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF / 2x build parity SHA-256: ``
- Self-tests: `44/44 PASS` (`MAGIC=0x50534632`, `DET_SUM=990`)
- 2x runtime parity SHA-256 (`env -i PATH=""`, 32,768 B stdout): ``

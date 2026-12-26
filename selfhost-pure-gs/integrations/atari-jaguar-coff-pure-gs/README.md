# atari-jaguar-coff-pure-gs

Pure-GS zero-libc static ELF64 validator for the **Atari Jaguar `.cof` COFF Executable** 20-byte big-endian file header (`0x0150`), optional 28-byte a.out header, and 40-byte section table framing.

## Scope & Checks
- **File Header (20B):** BE16 `f_magic == 0x0150`, BE16 `f_nscns` in `1..32`, BE16 `f_opthdr` in `{0, 28}`, overflow-safe bit-31 checks on `f_symptr`/`f_nsyms`, bounds check `f_symptr <= buf_len`.
- **Section Table (40B each):** flat iterative walk over `f_nscns` entries checking printable ASCII/NUL 8-byte `s_name`, overflow-safe bit-31 checks on `s_size`/`s_scnptr`, and bounds check `s_scnptr + s_size <= buf_len` for non-zero `s_scnptr`.

## Build & Verification
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile atari_jaguar_coff_pure_gs_gate.gs atari_jaguar_coff_pure_gs_gate.elf --geo 8192,0,0 --region-result`
- ELF64: static zero-libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`, size `14794` bytes
- Build SHA-256: `e92d150a76f65437a00d4f7dfe712483906fb294d4447fe542448569c08eb7ca`
- Self-test: `44/44 PASS` (summary ABI `(1, 44, 44, 0, 16, 14, 14, 0x4A434F46)`)
- 2-run parity (`env -i PATH=""`): `36061071b7d13d2cb1f5be8e54e268d9217827d84c3e154160e8e4ef74e2f68b`

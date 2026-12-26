# DEC ULTRIX/MIPS ECOFF Header Guard (Pure-GS Zero-Libc)

Deterministic standalone Pure-GS zero-libc validator for the DEC ULTRIX/MIPS ECOFF 20-byte file header and optional 56-byte `a.out` optional header.

## Verified Checks (`44/44 PASS`)
- **Endianness & magic:** detects BE/LE from `f_magic` in `{0x0160 (MIPSEB), 0x0162 (MIPSEL), 0x0163 (MIPSEB UCODE), 0x0166 (MIPSEL UCODE)}`, rejecting invalid/swapped magics and truncation (`buf_len < 20`).
- **File header bounds:** `f_nscns` in `1..64`, `f_opthdr` in `{0, 56}` (requiring `buf_len >= 76` when `56`), `f_symptr == 0` requires `f_nsyms == 0`, otherwise `f_symptr` in `[20 + f_opthdr + f_nscns*40, buf_len]` with bit-31 rejected on `f_symptr` and `f_nsyms`.
- **Optional header (`f_opthdr == 56`):** `o_magic` in `{0x0107, 0x0108, 0x010B}` and non-negative (bit-31 clear) `tsize`, `dsize`, and `bsize`.
- **Build & runtime:** static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true` via `gs_driver_p3.elf --det-compile`, 2x reproducible build & runtime SHA-256 parity under `env -i PATH=""`.

## Artifacts
- `dec_ultrix_ecoff_hdr_pure_gs_gate.gs`
- `dec_ultrix_ecoff_hdr_pure_gs_gate.elf` (`12954` B, SHA-256 `17fe26576a7a68ac5f695e07754728634c20fc8a33a5a1fe66b0d8d875ccd637`)
- Runtime output SHA-256: `4ca406f6c27ea86ebe9a92f7fe791429b0a81bad0d574f3a74c13655c130eb95`
- `SHA256SUMS`

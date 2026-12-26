# amiga-hunk-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for the **AmigaOS Hunk Executable Header (`HUNK_HEADER`, `0x000003F3` BE32)** and hunk size table framing.

## Scope & Checks
- **Magic:** exact BE32 `0x000003F3` (`HUNK_HEADER`).
- **Resident Library List:** zero-terminated (`str_len_longs == 0`); non-empty/invalid list rejected.
- **Table & Range:** BE32 `table_size` in `1..256`, `0 <= first_hunk < table_size`, `first_hunk <= last_hunk < table_size`.
- **Hunk Size Table:** flat iterative walk over `(last_hunk - first_hunk + 1)` BE32 entries, masking top 2 memory-flag bits (`0x3FFFFFFF`), rejecting truncation, zero-size hunks, unsupported extended flag `0xC0000000`, and cumulative bit-31 overflow.

## Build & Verification
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile amiga_hunk_hdr_pure_gs_gate.gs amiga_hunk_hdr_pure_gs_gate.elf --geo 8192,0,0 --region-result`
- ELF64: static zero-libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`, size `12106` bytes
- Build SHA-256: `314aa4604ea71984de343e134920af494442ef744530bd908d4e1a69d898fa0f`
- Self-test: `44/44 PASS` (summary ABI `(1, 44, 44, 0, 16, 14, 14, 0x48554E4B)`)
- 2-run parity (`env -i PATH=""`): `485fec41f78124c1f380544b1985335e171cf4b4970880cfc07a91efcc1b1833`

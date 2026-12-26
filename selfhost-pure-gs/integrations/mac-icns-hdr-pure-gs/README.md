# mac-icns-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc Apple macOS `.icns` container header and typed OSType chunk-table validator gate (`BL-051`).

## Scope & Guarantees
- **Container header (`0x00..0x07`):**
  - Exact 4-byte ASCII magic `"icns"`.
  - BE32 `total_size` parsed as `(hi16, lo16)` pair (zero bit-31 signed `i32` shifts): requires `>= 8`, `< 0x80000000`, and exact match to `buf_len` (rejects oversized declared lengths and trailing leftover bytes).
- **Flat iterative OSType chunk walk:**
  - Each chunk requires 4 printable ASCII OSType bytes (`0x20..0x7E`; tracks `"TOC "`, `"ic07"`–`"ic10"`, `"is32"`/`"il32"`, `"s8mk"`/`"l8mk"`).
  - BE32 `chunk_size >= 8`, `< 0x80000000`, and `pos + chunk_size <= total_size` with exact EOF match.
- **Rejections:** truncated header (`< 8` B), bad `"icns"` magic, short/bit-31/oversized `total_size`, trailing leftover bytes, truncated chunk header, non-printable OSType bytes, chunk size `< 8`/bit-31, chunk overflow.
- **Implementation:** strict single-use linear `s:ints` (zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, zero libc).

## Gate & ABI
- Source: `mac_icns_hdr_pure_gs_gate.gs`
- Binary: `mac_icns_hdr_pure_gs_gate.elf` (compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Checks: `44/44` (`s[7936..7943] = (overall_ok, passed, total, last_fail, hdr_ok, chunks_ok, abi_ver=1, magic=0x49434E53)`)

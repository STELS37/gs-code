# minix-sb-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for Minix v1, v2, and v3 superblocks (`BL-051`).

## Scope & Guarantees
- **Magic allowlist (little-endian `u16`):**
  - v1 (offset `16`): `0x137F` (14-char names), `0x138F` (30-char names)
  - v2 (offset `16`): `0x2468` (14-char names), `0x2478` (30-char names)
  - v3 (offset `24`): `0x4D5A`
- **Field & Geometry security guards:**
  - Exact minimum lengths: v1 `>= 20` B, v2 `>= 24` B, v3 `>= 32` B.
  - `ninodes > 0`, `nzones > 0`, `imap_blocks >= 1`, `zmap_blocks >= 1`, `log_zone_size <= 8`, `max_size > 0`.
  - Overflow-safe `2 + imap_blocks + zmap_blocks` check (`<= 65535`).
  - `firstdatazone >= 2 + imap_blocks + zmap_blocks` and `< nzones` (full unsigned 32-bit comparison via `(hi16, lo16)` pairs, zero signed `i32` bit-31 shifts).
  - For v1/v2: `s_state` strictly in `{1 (valid), 2 (error)}`.
  - For v3: `s_blocksize` strictly in `{1024, 2048, 4096}`.
- **Implementation:** strict single-use linear `s:ints` (zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, zero libc).

## Gate & ABI
- Source: `minix_sb_pure_gs_gate.gs`
- Binary: `minix_sb_pure_gs_gate.elf` (compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Checks: `42/42` (`s[7936..7943] = (overall_ok, passed, total, last_fail, hdr_ok, geo_ok, abi_ver=1, magic=0x4D4E5833)`)

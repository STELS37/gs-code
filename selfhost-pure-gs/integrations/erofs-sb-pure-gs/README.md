# erofs-sb-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for the Linux EROFS superblock (`struct erofs_super_block`, `128` bytes LE, `BL-051`).

## Scope & Guarantees
- **Superblock framing (`>= 128` bytes):**
  - Exact LE magic `0xE0F5E1E2` (`0xE2 0xE1 0xF5 0xE0`) at offset `0`.
  - `blkszbits` in `9..16` (`512`..`65536` B; typical `12` = `4096` B).
  - `sb_extslots <= 16` and `dirblkbits <= 16`.
  - `root_nid > 0`, `blocks > 0`.
  - Overflow-safe full unsigned 32-bit `(hi16, lo16)` bounds checks: `meta_blkaddr < blocks` and `xattr_blkaddr <= blocks`.
- **Security guards:**
  - Non-zero 16-byte `uuid` (`bytes 48..63`).
  - `feature_incompat` allowlist mask `0x000007FF` (rejects any unknown/reserved bit outside known Linux EROFS features: `ZERO_PADDING`, `COMPR_CFGS`, `BIG_PCLUSTER`, `CHUNKED_FILE`, `DEVICE_TABLE`, `COMPR_HEAD2`, `ZTAILPACKING`, `FRAGMENTS`, `DEDUPE`, `XATTR_PREFIXES`, `48BIT`).
  - Checksum presence guard: when `EROFS_FEATURE_COMPAT_SB_CHKSUM` (`0x01`) is set, `checksum` (`bytes 4..7`) must be non-zero.
  - Truncation rejection (`in_len < 128`).
- **Implementation:** strict single-use linear `s:ints` (zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, zero libc).

## Gate & ABI
- Source: `erofs_sb_pure_gs_gate.gs`
- Binary: `erofs_sb_pure_gs_gate.elf` (compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Checks: `42/42` (`s[7936..7943] = (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x45524F46)`)

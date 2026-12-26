# xar-toc-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for the Apple XAR (eXtensible ARchive) 28/32-byte big-endian header and compressed TOC stream sanity (`BL-051`).

## Scope & Guarantees
- **XAR header framing (big-endian):**
  - Exact magic `"xar!"` (`0x78 0x61 0x72 0x21`).
  - `header_size` strictly in `{28, 32}`; when `header_size == 32`, bytes `28..31` must be zero padding.
  - `version` strictly `== 1`.
  - Exact bounds check: `header_size + toc_length_compressed <= buf_len`.
- **Security & anti-bomb guards:**
  - `toc_length_compressed > 0` and fits in `<= 16 MiB` (`16,777,216` B), upper 32 bits of both u64 length fields strictly `0`.
  - `toc_length_uncompressed >= toc_length_compressed` and `<= 16 MiB`.
  - Overflow-safe anti-bomb compression ratio guard: `toc_length_uncompressed <= toc_length_compressed * 100`.
  - `cksum_alg` allowlist `0..4` (`0` none, `1` SHA-1, `2` MD5, `3` SHA-256, `4` SHA-512); rejects MD5 (`2`) when `strict_mode == 1`.
  - RFC 1950 zlib header check at start of compressed TOC (`CMF == 0x78` and `(CMF * 256 + FLG) % 31 == 0`).
- **Implementation:** strict single-use linear `s:ints` (zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, zero libc).

## Gate & ABI
- Source: `xar_toc_hdr_pure_gs_gate.gs`
- Binary: `xar_toc_hdr_pure_gs_gate.elf` (compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Checks: `42/42` (`s[7936..7943] = (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x58415231)`)

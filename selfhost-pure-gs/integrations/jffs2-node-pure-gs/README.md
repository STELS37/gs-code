# jffs2-node-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for the Linux JFFS2 raw node stream (`BL-051`).

## Scope & Guarantees
- **Node header framing (little-endian `12`-byte `jffs2_unknown_node`):**
  - Exact LE magic `0x1985` (`0x1984` legacy compat rejected in strict v2 mode).
  - `nodetype` allowlist: `DIRENT` (`0xE001`), `INODE` (`0xE002`), `CLEANMARKER` (`0x2003`), `PADDING` (`0x2004`), `SUMMARY` (`0xE006`), `XATTR` (`0xE008`).
  - `totlen >= 12`, overflow-safe bounds check against remaining buffer, 4-byte aligned stream advance `((totlen + 3) / 4) * 4`, and exact stream consumption (`off == in_len`).
  - Non-zero `hdr_crc` integrity guard.
- **Per-node & anti-bomb security guards:**
  - `CLEANMARKER`: strictly `totlen == 12`.
  - `INODE`: `totlen >= 68`, `ino > 0`, `isize <= 16 MiB` (`16,777,216` B) anti-bomb cap.
  - `DIRENT`: `nsize` in `1..255`, `totlen >= 40 + nsize`, rejects `NUL`/`'/'` in name bytes and `"."`/`".."` traversal entries.
  - Node count anti-bomb cap: `<= 24` nodes per stream.
- **Implementation:** strict single-use linear `s:ints` (zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, zero libc).

## Gate & ABI
- Source: `jffs2_node_pure_gs_gate.gs`
- Binary: `jffs2_node_pure_gs_gate.elf` (compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Checks: `42/42` (`s[7936..7943] = (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x4A465332)`)

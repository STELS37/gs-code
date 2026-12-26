# ufs2-sb-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for BSD UFS2 / FFS2 superblocks (`struct fs`, 1376-byte little-endian).

## Coverage

- Exact LE magic `0x19540119` (`FS_UFS2_MAGIC`, bytes `0x19 0x01 0x54 0x19`) at offset `0x55C` (`1372`).
- `fs_bsize` power-of-2 allowlist `{4096, 8192, 16384, 32768, 65536}` at `0x030`.
- `fs_fsize` power-of-2 bounds `512..fs_bsize` at `0x034`.
- `fs_frag` allowlist `{1, 2, 4, 8}` with exact `fs_fsize * fs_frag == fs_bsize` at `0x038`.
- Overflow-safe byte-wise `fs_bmask == ~(fs_bsize - 1)` check at `0x048`.
- Geometry bounds: `fs_ncg >= 1` (`0x02C`), `fs_ipg >= 1` (`0x0B8`), `fs_fpg >= fs_frag` (`0x0BC`).
- 64-bit unsigned volume bounds: `fs_size > 0` (`0x438`), `fs_dsize <= fs_size` (`0x440`).
- `fs_clean` allowlist `{0, 1}` (`0x0CC`) and printable ASCII NUL-padded `fs_fsmnt` guard (`0x0D4`, 32 bytes).
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ufs2-sb-pure-gs/ufs2_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ufs2-sb-pure-gs/ufs2_sb_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x55465332)`.

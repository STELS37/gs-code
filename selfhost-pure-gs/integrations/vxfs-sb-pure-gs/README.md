# vxfs-sb-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the **Veritas VxFS Superblock** (LE magic `0xA501FCF5`).

## Verified Security Guards
- Truncation guard: `buf_len >= 1024`.
- Exact LE32 magic: `0xF5 0xFC 0x01 0xA5` (`0xA501FCF5`), byte-by-byte to avoid bit-31 signed overflow.
- `vs_version` allowlist: `1..15`.
- `vs_bsize` power-of-2 allowlist: `1024`, `2048`, `4096`, `8192`.
- Geometry bounds: `vs_size > 0`, `vs_dsize > 0 && vs_dsize <= vs_size`, `vs_ndsb >= 1`, `vs_ninode >= 1`, `vs_ctime > 0`, `vs_clean` within `0..255`, `vs_loglen > 0 && vs_loglen <= vs_size`.
- Volume name guard: strict printable ASCII (`0x20..0x7E`) NUL-padded `vs_volname` (rejects control bytes, non-ASCII, and non-zero bytes after NUL terminator).
- Rejects zeroed, truncated, and bit-31 overflowed superblock fields.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vxfs-sb-pure-gs/vxfs_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vxfs-sb-pure-gs/vxfs_sb_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Zero-libc standalone ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), strict linear `s:ints`, zero recursion, zero nested `iterate`, `44/44 PASS` with 2-run SHA-256 parity under `env -i PATH=""`.

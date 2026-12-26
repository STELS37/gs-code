# hdf5-sb-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for the HDF5 Superblock (v0, v2, v3).

## Checks Enforced

- Exact 8-byte signature `\x89HDF\r\n\x1a\n` (`89 48 44 46 0D 0A 1A 0A`)
- Superblock version allowlist `{0, 2, 3}` (rejects `1` and `>= 4`)
- `size_of_offsets` and `size_of_lengths` in `{2, 4, 8}`
- Matching minimum header size (v0: `48 + 6*O`, 96 B for `O=8`; v2/v3: `16 + 4*O`, 48 B for `O=8`)
- `base_addr == 0` (rejects non-zero relocated base)
- `eof_addr >= hdr_size && eof_addr <= buf_len` with high-bit / upper-32-bit anti-overflow checks
- v2 `consistency_flags == 0` (strict mode); v3 reserved bits `(flags & 0xFA) == 0`
- v2/v3 `superblock_ext_addr` and `root_group_addr` (and v0 `root_group_addr`) either undefined (all `0xFF`) or within `[hdr_size, eof_addr)`

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hdf5-sb-pure-gs/hdf5_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hdf5-sb-pure-gs/hdf5_sb_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } \
  | env -i PATH="" ./selfhost-pure-gs/integrations/hdf5-sb-pure-gs/hdf5_sb_pure_gs_gate.elf > out.bin
```

Summary tuple at `s[7936..7943]`: `(0, 48, 48, 0, 47, 0, 1212433973, 1)` (`0x48444635` = `"HDF5"`).

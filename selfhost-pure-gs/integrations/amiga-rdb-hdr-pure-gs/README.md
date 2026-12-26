# amiga-rdb-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for the Amiga Rigid Disk Block (`"RDSK"`, 256-byte big-endian header).

## Coverage

- Framing: `buf_len >= 256`, exact BE magic `"RDSK"` (`0x52 0x44 0x53 0x4B`).
- Checksum: `rdb_SummedLongs == 64` and exact mod-`2^32` sum of the first 64 BE32 words `== 0` (computed with `(hi16, lo16)` limbs, zero signed `i32` bit-31 shifts).
- Fields: `rdb_HostID <= 7`, `rdb_BlockBytes` power-of-2 allowlist `{512, 1024, 2048, 4096}`, `rdb_Flags` reserved mask (only defined bits `0x0000007F`).
- Geometry: `rdb_Cylinders > 0`, `rdb_Sectors > 0`, `rdb_Heads > 0`, `rdb_RDBBlocksLo <= rdb_RDBBlocksHi`, `rdb_LoCylinder <= rdb_HiCylinder < rdb_Cylinders`.
- Linked list pointers (`rdb_BadBlockList`, `rdb_PartitionList`, `rdb_FileSysHeaderList`): `0xFFFFFFFF` (end) or valid non-zero block index with bit 31 clear.
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/amiga-rdb-hdr-pure-gs/amiga_rdb_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/amiga-rdb-hdr-pure-gs/amiga_rdb_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x5244534B)`.

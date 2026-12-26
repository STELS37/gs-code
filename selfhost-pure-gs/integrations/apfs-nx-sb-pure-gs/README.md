# Apple APFS Container Superblock ("NXSB") Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security verifier for Apple APFS Container Superblock (`GS-CODE-PURE-GS-APFS-NX-SB-GUARD-CLOSURE`, `BL-051`).

## Properties
- **Strict linear `s:ints`**: no recursion, no nested `iterate`, no reuse of linear bindings, no signed i32 bit-31 shifts, no `record` identifier, no eager `ints_set` inside nested ternaries.
- **Superblock framing**: exact LE magic `"NXSB"` (`0x4E 0x58 0x53 0x42`) at offset 32, `o_xid > 0`, `o_type & 0xFFFF == 1`, `nx_block_size` power-of-2 in `{4096, 8192, 16384, 32768, 65536}`, `nx_block_count > 0`, non-zero 16-byte `nx_uuid`.
- **Geometry & anti-overflow guards**: `nx_xp_desc_blocks` and `nx_xp_data_blocks` in `1..block_count-1`, non-overlapping `xp_desc_base` vs `xp_data_base` within `block_count`, `nx_omap_oid > 0`, `nx_max_file_systems` in `1..100`, `xp_desc_len <= xp_desc_blocks`, `xp_data_len <= xp_data_blocks`, high32/bit-31 overflow rejection.
- **Zero-libc deterministic ELF64**: `apfs_nx_sb_pure_gs_gate.elf` (`` B, `sha256:`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- **Gate**: `42/42 PASS`, summary magic `0x4E585342` (`"NXSB"` = `1314411330`), 2-run SHA-256 parity under `env={}` and `env -i PATH=""`: ``.

## Artifacts
- `apfs_nx_sb_pure_gs_gate.gs`
- `apfs_nx_sb_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`

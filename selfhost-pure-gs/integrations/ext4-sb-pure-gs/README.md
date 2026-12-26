# Linux ext2/ext3/ext4 Superblock Pure-GS Zero-Libc Security Guard

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the Linux ext2/ext3/ext4 1024-byte superblock (`ext4_sb_pure_gs_gate.{gs,elf}`).

- **Superblock framing:** exact 1024-byte layout, LE magic `0xEF53` at offset `0x38` (56), `s_log_block_size` in `0..6` (`1024..65536 B`), `s_first_data_block == 1` when `block_size == 1024` else `0`, `s_rev_level` in `{0, 1}`, `s_state` in `{1, 2, 4}`, `s_errors` in `{1, 2, 3}`.
- **Geometry & feature guards:** non-zero `s_inodes_count`, `s_blocks_count_lo`, `s_blocks_per_group`, `s_inodes_per_group`; unsigned 32-bit bounds (no bit-31 shifts) for `s_r_blocks_count_lo`, `s_free_blocks_count_lo`, `s_free_inodes_count`; `s_inode_size` power of 2 in `128..1024` when `rev >= 1`; feature flag sanity (`rev == 0` requires zero flags, `INCOMPAT_64BIT` requires `s_desc_size >= 64`).
- **ABI:** `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`; summary tuple at `s[7936..7943]` (`magic = 0x45585434` `"EXT4"`).
- **Verification:** `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `46/46 PASS`, 2-run SHA-256 parity under `env -i PATH=""`.

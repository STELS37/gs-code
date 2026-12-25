// std/ext4_superblock.gs — Canonical Linux ext4 Superblock Geometry Contract (Pure-GS)
// Validates magic 0xEF53, s_log_block_size in [0..6] (1KiB..64KiB), inode_size pow2 in [128..4096], avail>=1024.

fn ext4_magic() -> int = 61267; // 0xEF53
fn ext4_ok() -> int = 0;
fn ext4_err_magic() -> int = -1;
fn ext4_err_bsize() -> int = -2;
fn ext4_err_isize() -> int = -3;
fn ext4_err_count() -> int = -4;

fn ext4_is_pow2(v: int) -> bool = v > 0 && (v & (v - 1)) == 0;

fn ext4_block_size(log_bs: int) -> int =
  (log_bs < 0 || log_bs > 6) ? -1 : (1024 << log_bs);

fn ext4_validate_sb(magic: int, log_bsize: int, inode_size: int, blocks_count: int, inodes_count: int) -> int =
  magic != ext4_magic() ? ext4_err_magic() :
  (log_bsize < 0 || log_bsize > 6 ? ext4_err_bsize() :
  (!ext4_is_pow2(inode_size) || inode_size < 128 || inode_size > 4096 ? ext4_err_isize() :
  (blocks_count <= 0 || inodes_count <= 0 ? ext4_err_count() : ext4_ok())));

// Minimal 1024 B header validator (merged from ext4_sb_hdr.gs; preserves -1 len/-2 magic/-3 bsize codes).
fn ext4_sb_validate(magic: int, log_bs: int, avail: int) -> int =
  avail < 1024 ? -1 :
  (magic != ext4_magic() ? -2 :
  ((log_bs < 0 || log_bs > 6) ? -3 : ext4_ok()));

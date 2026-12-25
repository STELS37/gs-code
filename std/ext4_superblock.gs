// std/ext4_superblock.gs — Linux ext4 Superblock Geometry Contract (Pure-GS)
// Validates magic 0xEF53, s_log_block_size in [0..6] (1KiB..64KiB), inode_size pow2 in [128..4096].

fn ext4_magic() -> int = 61267; // 0xEF53
fn ext4_ok() -> int = 0;
fn ext4_err_magic() -> int = -1;
fn ext4_err_bsize() -> int = -2;
fn ext4_err_isize() -> int = -3;
fn ext4_err_count() -> int = -4;

fn ext4_is_pow2(v: int) -> bool = v > 0 && (v & (v - 1)) == 0;

fn ext4_validate_sb(magic: int, log_bsize: int, inode_size: int, blocks_count: int, inodes_count: int) -> int =
  magic != ext4_magic() ? ext4_err_magic() :
  (log_bsize < 0 || log_bsize > 6 ? ext4_err_bsize() :
  (!ext4_is_pow2(inode_size) || inode_size < 128 || inode_size > 4096 ? ext4_err_isize() :
  (blocks_count <= 0 || inodes_count <= 0 ? ext4_err_count() : ext4_ok())));

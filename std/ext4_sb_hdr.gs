// std/ext4_sb_hdr.gs — Linux ext4 Superblock (1024 B) Contract (Pure-GS)
// Validates avail>=1024, magic==0xEF53 (61267), log_block_size (0..6).

fn ext4_sb_ok() -> int = 0;
fn ext4_sb_err_len() -> int = -1;
fn ext4_sb_err_magic() -> int = -2;
fn ext4_sb_err_bsize() -> int = -3;

fn ext4_block_size(log_bs: int) -> int =
  (log_bs < 0 || log_bs > 6) ? -1 : (1024 << log_bs);

fn ext4_sb_validate(magic: int, log_bs: int, avail: int) -> int =
  avail < 1024 ? ext4_sb_err_len() :
  (magic != 61267 ? ext4_sb_err_magic() :
  ((log_bs < 0 || log_bs > 6) ? ext4_sb_err_bsize() : ext4_sb_ok()));

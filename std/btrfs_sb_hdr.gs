// std/btrfs_sb_hdr.gs — Btrfs Superblock (4096 B) Contract (Pure-GS)
// Validates avail>=4096, magic_lo==0x5248425F (1380467295), magic_hi==0x4D5F5366 (1298092902),
// sectorsize power-of-two in [4096,65536], nodesize power-of-two in [4096,65536] and >= sectorsize.

fn btrfs_ok() -> int = 0;
fn btrfs_err_len() -> int = -1;
fn btrfs_err_magic() -> int = -2;
fn btrfs_err_sector() -> int = -3;
fn btrfs_err_node() -> int = -4;

fn btrfs_is_pow2(x: int) -> int = (x > 0 && (x & (x - 1)) == 0) ? 1 : 0;

fn btrfs_sb_validate(mlo: int, mhi: int, ssz: int, nsz: int, avail: int) -> int =
  avail < 4096 ? btrfs_err_len() :
  ((mlo != 1380467295 || mhi != 1298092902) ? btrfs_err_magic() :
  ((ssz < 4096 || ssz > 65536 || btrfs_is_pow2(ssz) == 0) ? btrfs_err_sector() :
  ((nsz < ssz || nsz > 65536 || btrfs_is_pow2(nsz) == 0) ? btrfs_err_node() : btrfs_ok())));

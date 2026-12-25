// std/btrfs_sb_hdr.gs — Btrfs Superblock (4096 B) Contract (Pure-GS)
// Validates avail>=4096, magic_lo==0x5248425F (1380467295), magic_hi==0x4D5F5366 (1298092902),
// sectorsize power-of-two in [4096,65536], nodesize power-of-two in [4096,65536] and >= sectorsize.

import std/hdr_status
fn btrfs_is_pow2(x: int) -> int = (x > 0 && (x & (x - 1)) == 0) ? 1 : 0;

fn btrfs_sb_validate(mlo: int, mhi: int, ssz: int, nsz: int, avail: int) -> int =
  avail < 4096 ? gs_hdr_err1() :
  ((mlo != 1380467295 || mhi != 1298092902) ? gs_hdr_err2() :
  ((ssz < 4096 || ssz > 65536 || btrfs_is_pow2(ssz) == 0) ? gs_hdr_err3() :
  ((nsz < ssz || nsz > 65536 || btrfs_is_pow2(nsz) == 0) ? gs_hdr_err4() : gs_hdr_ok())));

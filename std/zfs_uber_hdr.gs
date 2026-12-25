// std/zfs_uber_hdr.gs — ZFS Uberblock (128 B min) Contract (Pure-GS)
// Validates avail>=128, magic==0x00BAB10C (12235020), version in [1,5000], txg>=1.

import std/hdr_status
fn zfs_uber_validate(magic: int, ver: int, txg: int, avail: int) -> int =
  avail < 128 ? gs_hdr_err1() :
  (magic != 12235020 ? gs_hdr_err2() :
  ((ver < 1 || ver > 5000) ? gs_hdr_err3() :
  (txg < 1 ? gs_hdr_err4() : gs_hdr_ok())));

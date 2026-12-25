// std/zfs_uber_hdr.gs — ZFS Uberblock (128 B min) Contract (Pure-GS)
// Validates avail>=128, magic==0x00BAB10C (12235020), version in [1,5000], txg>=1.

fn zfs_ub_ok() -> int = 0;
fn zfs_ub_err_len() -> int = -1;
fn zfs_ub_err_magic() -> int = -2;
fn zfs_ub_err_ver() -> int = -3;
fn zfs_ub_err_txg() -> int = -4;

fn zfs_uber_validate(magic: int, ver: int, txg: int, avail: int) -> int =
  avail < 128 ? zfs_ub_err_len() :
  (magic != 12235020 ? zfs_ub_err_magic() :
  ((ver < 1 || ver > 5000) ? zfs_ub_err_ver() :
  (txg < 1 ? zfs_ub_err_txg() : zfs_ub_ok())));

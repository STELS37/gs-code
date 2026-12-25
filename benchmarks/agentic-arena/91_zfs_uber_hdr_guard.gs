import std/zfs_uber_hdr

// ZFS uberblock positive + fail-closed zero-TXG guard.
fn solve(ver:int, txg:int) -> int =
  let pos = zfs_uber_validate(12235020, ver, txg, 128) in
  let neg = zfs_uber_validate(12235020, ver, 0, 128) in
  (pos == 0 && neg == -4) ? (ver + txg) : -1;

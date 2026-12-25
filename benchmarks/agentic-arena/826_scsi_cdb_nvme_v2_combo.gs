import std/scsi_cdb_hdr
import std/nvme_sqe_hdr

// Arena v2 expansion (826_scsi_cdb_nvme_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = scsi_cdb_len(128) == a && scsi_cdb_len(160) == b && nvme_sqe_validate(255, 2, 2, 65535, 64) == 0 in
  let neg = scsi_cdb_validate(128, 15) == -3 && nvme_sqe_validate(256, 0, 0, 0, 64) == -2 in
  (pos && neg) ? (a + b + 6) : -1;

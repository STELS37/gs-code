import std/macho64_hdr
import std/scsi_cdb_hdr

// Arena v2 expansion (822_macho64_hdr_scsi_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = macho64_validate(4277009103, 16777223, 2, 0, a) == 0 && scsi_cdb_len(32) == b && scsi_cdb_validate(32, b) == 0 in
  let neg = macho64_validate(4277009103, 99, 2, 0, 32) == -3 && scsi_cdb_len(96) == -1 in
  (pos && neg) ? (a + b + 6) : -1;

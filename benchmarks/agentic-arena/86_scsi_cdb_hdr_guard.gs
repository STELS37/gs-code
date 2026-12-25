import std/scsi_cdb_hdr

// SPC-5 SCSI CDB group-code length positive + fail-closed short-buffer guard.
fn solve(opcode:int, avail:int) -> int =
  let pos = scsi_cdb_validate(opcode, avail) in
  let neg = scsi_cdb_validate(opcode, 4) in
  (pos == 0 && neg == -3) ? (scsi_cdb_len(opcode) + avail) : -1;

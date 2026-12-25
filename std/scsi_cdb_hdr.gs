// std/scsi_cdb_hdr.gs — SPC-5 SCSI CDB Group-Code Length Contract (Pure-GS)
// Groups 0->6 B, 1/2->10 B, 4->16 B, 5->12 B; groups 3/6/7 vendor/reserved (-1).

fn scsi_cdb_ok() -> int = 0;
fn scsi_cdb_err_op() -> int = -1;
fn scsi_cdb_err_grp() -> int = -2;
fn scsi_cdb_err_len() -> int = -3;

fn scsi_cdb_len(opcode: int) -> int =
  (opcode < 0 || opcode > 255) ? -1 :
  (((opcode >> 5) == 0) ? 6 :
  (((opcode >> 5) == 1 || (opcode >> 5) == 2) ? 10 :
  (((opcode >> 5) == 4) ? 16 :
  (((opcode >> 5) == 5) ? 12 : -1))));

fn scsi_cdb_validate(opcode: int, avail: int) -> int =
  (opcode < 0 || opcode > 255) ? scsi_cdb_err_op() :
  (scsi_cdb_len(opcode) < 0 ? scsi_cdb_err_grp() :
  (avail < scsi_cdb_len(opcode) ? scsi_cdb_err_len() : scsi_cdb_ok()));

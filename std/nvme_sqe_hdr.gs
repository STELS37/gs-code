// std/nvme_sqe_hdr.gs — NVMe Base Spec Submission Queue Entry (64 B) Contract (Pure-GS)
// Validates avail>=64, fuse (0..2), psdt (0..2), opcode (0..255), cid (0..65535).

import std/hdr_status
fn nvme_sqe_validate(opcode: int, fuse: int, psdt: int, cid: int, avail: int) -> int =
  avail < 64 ? gs_hdr_err1() :
  ((opcode < 0 || opcode > 255) ? gs_hdr_err2() :
  ((fuse < 0 || fuse > 2) ? gs_hdr_err3() :
  ((psdt < 0 || psdt > 2) ? gs_hdr_err4() :
  ((cid < 0 || cid > 65535) ? gs_hdr_err5() : gs_hdr_ok()))));

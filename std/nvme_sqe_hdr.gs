// std/nvme_sqe_hdr.gs — NVMe Base Spec Submission Queue Entry (64 B) Contract (Pure-GS)
// Validates avail>=64, fuse (0..2), psdt (0..2), opcode (0..255), cid (0..65535).

fn nvme_sqe_ok() -> int = 0;
fn nvme_sqe_err_len() -> int = -1;
fn nvme_sqe_err_opcode() -> int = -2;
fn nvme_sqe_err_fuse() -> int = -3;
fn nvme_sqe_err_psdt() -> int = -4;
fn nvme_sqe_err_cid() -> int = -5;

fn nvme_sqe_validate(opcode: int, fuse: int, psdt: int, cid: int, avail: int) -> int =
  avail < 64 ? nvme_sqe_err_len() :
  ((opcode < 0 || opcode > 255) ? nvme_sqe_err_opcode() :
  ((fuse < 0 || fuse > 2) ? nvme_sqe_err_fuse() :
  ((psdt < 0 || psdt > 2) ? nvme_sqe_err_psdt() :
  ((cid < 0 || cid > 65535) ? nvme_sqe_err_cid() : nvme_sqe_ok()))));

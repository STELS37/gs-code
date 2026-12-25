import std/nvme_sqe_hdr

// NVMe 64-byte Submission Queue Entry positive + fail-closed short-buffer guard.
fn solve(opcode:int, avail:int) -> int =
  let pos = nvme_sqe_validate(opcode, 0, 0, 1, avail) in
  let neg = nvme_sqe_validate(opcode, 0, 0, 1, 32) in
  (pos == 0 && neg == -1) ? (avail + opcode) : -1;

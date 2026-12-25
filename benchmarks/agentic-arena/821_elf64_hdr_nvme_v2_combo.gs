import std/elf64_ehdr_check
import std/nvme_sqe_hdr

// Arena v2 expansion (821_elf64_hdr_nvme_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = elf64_ehdr_validate(2135247942, 2, 1, a, a) == 0 && nvme_sqe_validate(1, 0, 0, 7, b) == 0 in
  let neg = elf64_ehdr_validate(0, 2, 1, 64, 64) == -2 && nvme_sqe_validate(1, 3, 0, 7, 64) == -3 in
  (pos && neg) ? (a + b + 6) : -1;

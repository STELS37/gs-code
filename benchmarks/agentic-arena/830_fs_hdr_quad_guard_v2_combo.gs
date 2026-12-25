import std/elf64_ehdr_check
import std/nvme_sqe_hdr
import std/btrfs_sb_hdr
import std/rtsp_status

// Arena v2 expansion (830_fs_hdr_quad_guard_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = elf64_ehdr_validate(2135247942, 2, 1, a, a) == 0 && nvme_sqe_validate(0, 0, 0, 1, a) == 0 && btrfs_is_pow2(b) == 1 && rtsp_status_validate(20, 200, 1) == 0 in
  let neg = elf64_ehdr_validate(2135247942, 2, 1, 64, 63) == -1 && rtsp_status_validate(20, 200, -1) == -3 in
  (pos && neg) ? (a + b + 6) : -1;

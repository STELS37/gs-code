import std/seccomp_bpf_insn
import std/gzip_header

// Arena v2 expansion (833_seccomp_bpf_gzip_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = scbpf_validate_filter_len(a) == 0 && scbpf_validate_ld_abs(0) == 0 && gz_validate_header(gz_id1(), gz_id2(), 8, 0, b) == 0 in
  let neg = scbpf_validate_filter_len(a + 1) == -1 && gz_validate_header(gz_id1(), gz_id2(), 8, 0, b - 1) == -4 in
  (pos && neg) ? (a + b + 6) : -1;

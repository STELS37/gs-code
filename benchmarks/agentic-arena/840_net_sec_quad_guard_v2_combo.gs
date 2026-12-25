import std/gzip_header
import std/rtcp_hdr
import std/http2_frame
import std/seccomp_bpf_insn

// Arena v2 expansion (840_net_sec_quad_guard_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = gz_validate_header(gz_id1(), gz_id2(), 8, 0, 10) == 0 && rtcp_validate(128, a, 0, 4) == 0 && h2f_default_max_len() == b && scbpf_validate_ld_abs(60) == 0 in
  let neg = scbpf_validate_ld_abs(61) == -2 && gz_validate_header(0, 0, 8, 0, 10) == -1 in
  (pos && neg) ? (a + b + 6) : -1;

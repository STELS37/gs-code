import std/seccomp_bpf_insn
import std/tcp_hdr

// Arena v2 expansion (839_seccomp_jmp_tcp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = scbpf_validate_jmp(0, 1, 2, a) == 0 && tcp_validate_hdr(80, 443, b, 2, b * 4) == 0 in
  let neg = scbpf_validate_jmp(0, a, 0, a) == -3 && tcp_validate_hdr(80, 443, 4, 2, 20) == -2 in
  (pos && neg) ? (a + b + 6) : -1;

import std/seccomp_bpf_insn

// Linux Seccomp-BPF filter positive + fail-closed unaligned ld_abs guard.
fn solve(n_insns:int, off_k:int) -> int =
  let pf = scbpf_validate_filter_len(n_insns) in
  let pl = scbpf_validate_ld_abs(off_k) in
  let neg = scbpf_validate_ld_abs(3) in
  (pf == 0 && pl == 0 && neg == -2) ? (n_insns + off_k) : -1;

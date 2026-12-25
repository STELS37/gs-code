import std/math

// Classic seccomp-BPF sock_filter program byte size (8 bytes per instruction + header).
fn solve(n_insns:int, hdr_bytes:int) -> int =
  let n = std_clamp(n_insns, 1, 4096) in
  n * 8 + std_max(0, hdr_bytes);

import std/semver
import std/varint

// Cross-module: SemVer 2.0.0 comparison symmetry + base-128 varint continuation guard.
fn solve(maj1:int, cont_byte:int) -> int =
  let pos = std_semver_cmp_core(maj1, 0, 0, 1, 9, 9) == 1 && std_varint_is_cont(cont_byte) == 1 in
  let neg = std_semver_cmp_core(1, 0, 0, maj1, 0, 0) == -1 && std_varint_is_cont(5) == 0 in
  (pos && neg) ? (maj1 * 10 + 1 + std_varint_max_bytes_u64() + std_varint_payload7(cont_byte)) : -1;

import std/service_descriptor
import std/semver

// Pillar 5 Zero-MD: GSD4 service descriptor + SemVer 2.0.0 order symmetry.
fn solve(max_bytes:int, maj1:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_semver_cmp_core(maj1, 0, 0, 1, 9, 9) == 1 in
  let neg = std_semver_cmp_core(1, 0, 0, maj1, 0, 0) == -1 in
  (pos && neg) ? (max_bytes + maj1 * 10 + 1) : -1;

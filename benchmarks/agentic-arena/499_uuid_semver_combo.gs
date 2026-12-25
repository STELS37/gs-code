import std/uuid
import std/semver

// ID/Version: RFC 4122/9562 UUID guard + SemVer 2.0.0 comparison symmetry.
fn solve(ver:int, maj1:int) -> int =
  let pos = std_uuid_version_valid(ver) == 1 && std_semver_cmp_core(maj1, 0, 0, 1, 9, 9) == 1 in
  let neg = std_uuid_version_valid(9) == 0 && std_semver_cmp_core(1, 0, 0, maj1, 0, 0) == -1 in
  (pos && neg) ? (std_uuid_str_len() + ver + maj1 * 10 + 1) : -1;

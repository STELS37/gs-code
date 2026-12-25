import std/frame-abi
import std/semver

// Pillar 5 ABI v2: Frame ABI v1 header + SemVer 2.0.0 comparison symmetry.
fn solve(hdr_words:int, maj1:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_semver_cmp_core(maj1, 0, 0, 1, 9, 9) == 1 in
  let neg = fabi_err_bad_magic() == 1 && std_semver_cmp_core(1, 0, 0, maj1, 0, 0) == -1 in
  (pos && neg) ? (hdr_words * 10 + 1 + maj1 * 10 + 1) : -1;

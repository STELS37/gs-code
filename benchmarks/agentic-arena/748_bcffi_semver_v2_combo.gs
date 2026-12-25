import std/bindgen_c_ffi
import std/semver

// Pillar 5 ABI v2: C FFI pointer alignment + SemVer 2.0.0 comparison.
fn solve(addr:int, maj1:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_semver_cmp_core(maj1, 0, 0, 1, 9, 9) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_semver_cmp_core(1, 0, 0, maj1, 0, 0) == -1 in
  (pos && neg) ? (addr + 16 + maj1 * 10 + 1) : -1;

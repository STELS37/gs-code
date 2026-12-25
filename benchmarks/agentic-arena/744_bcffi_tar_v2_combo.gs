import std/bindgen_c_ffi
import std/tar

// Pillar 5 ABI v2: C FFI pointer alignment + USTAR tar safe typeflag.
fn solve(addr:int, tflag:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_tar_is_safe_typeflag(50) == 0 in
  (pos && neg) ? (addr + 16 + tflag + 512) : -1;

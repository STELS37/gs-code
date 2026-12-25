import std/bindgen_c_ffi
import std/bindgen_unix_sock

// Pillar 5 ABI v2: C FFI pointer alignment + Unix socket O_NOFOLLOW safety.
fn solve(addr:int, path_len:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && busock_flags_safe(0) == 0 in
  (pos && neg) ? (addr + 16 + path_len + busock_max_path_len()) : -1;

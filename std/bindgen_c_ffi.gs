import std/frame_envelope_schema
// std/bindgen_c_ffi.gs — Pure-GS zero-libc C/SysV64 FFI stub binding contract for GSE4 envelopes
// Maps the 4-region ABI (resp, hdr, req, auth) to (ptr, cap) pairs with fail-closed negative errno.

fn bcffi_target_id() -> int = 3;
fn bcffi_abi_sysv64() -> int = 1;
fn bcffi_arg_count() -> int = 8; // 4 regions x (i32 *ptr, usize cap)
fn bcffi_word_align() -> int = 4;

// Map GSE4 status code (0..7) to fail-closed negative POSIX errno convention
fn bcffi_errno_map(env_status: int) -> int =
  env_status == 0 ? 0 :
  (env_status == 1 ? -22 :   // EINVAL (bad magic)
  (env_status == 2 ? -22 :   // EINVAL (bad version)
  (env_status == 3 ? -75 :   // EOVERFLOW (bounds)
  (env_status == 4 ? -38 :   // ENOSYS (bad opcode)
  (env_status == 5 ? -13 :   // EACCES (cap denied)
  (env_status == 6 ? -110 :  // ETIMEDOUT (expired)
  (env_status == 7 ? -1 : -5))))))); // EPERM (bad tag) / EIO (unknown)

// Verify pointer alignment to 4-byte i32 word boundary
fn bcffi_ptr_aligned(addr: int) -> int =
  addr != 0 && (addr & (bcffi_word_align() - 1)) == 0 ? 1 : 0;

// Verify FFI region capacities satisfy GSE4 minimum geometry
fn bcffi_abi_ok(resp_cap: int, hdr_cap: int, req_cap: int, auth_cap: int) -> int =
  fschema_geo_ok(resp_cap, hdr_cap, req_cap, auth_cap);

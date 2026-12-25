import std/base32_crockford
import std/blake2b
import std/netlink_hdr
import std/nfs_rpc_hdr

// Arena v2 expansion (910_closure_quad_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  b32c_char_val(50) + blake2b_digest_bytes() + nl_validate_hdr(a, 0, b) + nfs_rpc_validate(1, 0, a) + a + b;

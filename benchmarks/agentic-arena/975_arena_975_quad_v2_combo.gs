import std/x25519
import std/zip_lfh_hdr
import std/bgp_msg_hdr
import std/dns_wire

// Arena v2 expansion (975_arena_975_quad_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_x25519_key_bytes() + zip_lfh_base_len() + bgp_hdr_len() + dns_header_bytes() + a + b;

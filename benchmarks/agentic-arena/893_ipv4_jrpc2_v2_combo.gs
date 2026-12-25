import std/ipv4_hdr
import std/json_rpc2_hdr

// Arena v2 expansion (893_ipv4_jrpc2_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  ip4_hdr_bytes(a) + ip4_validate_hdr(a, 40, b) + jrpc_validate_request(true, true, false, false) + jrpc_validate_response(true, true, true, false, 0) + b;

import std/idl_emitter
import std/ip

// Pillar 5 Zero-MD: IDL target mask allowlist + IPv4 CIDR prefix/octet check.
fn solve(full_mask:int, prefix:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && std_ip_cidr_prefix_ok(33) == 0 in
  (pos && neg) ? (full_mask + prefix + 1) : -1;

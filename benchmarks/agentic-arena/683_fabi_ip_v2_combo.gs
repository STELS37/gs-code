import std/frame-abi
import std/ip

// Pillar 5 ABI v2: Frame ABI v1 header + IPv4 CIDR prefix/octet check.
fn solve(hdr_words:int, prefix:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 in
  let neg = fabi_err_bad_magic() == 1 && std_ip_cidr_prefix_ok(33) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + prefix + 1) : -1;

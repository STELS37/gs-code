import std/dns_wire
import std/dns_rr_parse

// Arena v2 expansion (892_dns_wire_rr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  dns_header_bytes() + dns_label_len_ok(a) + dns_name_len_ok(b) + dns_ptr_is_backward(b, a) + dns_jump_count_ok(4) + dnsrr_validate(1, 1, 300, 4, b);

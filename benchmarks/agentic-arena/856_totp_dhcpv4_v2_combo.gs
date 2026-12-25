import std/totp
import std/dhcpv4_hdr

// Arena v2 expansion (856_totp_dhcpv4_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let tk = std_totp_min_secret_len() == 10 && std_totp_default_step() == 30 && std_totp_min_digits() == 6 && std_totp_max_digits() == 8 && std_totp_pow10(a) == 1000000 in
  let dk = dhcp_validate_hdr(1, 1, 6, dhcp_magic_cookie(), b) == 0 && dhcp_validate_hdr(1, 1, 6, 0, b) == -4 in
  (tk && dk) ? (a + b + std_totp_default_step() + std_totp_min_secret_len() + dhcp_min_len()) : -1;

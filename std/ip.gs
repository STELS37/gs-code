// Canonical GS Standard Library: std/ip (ABI v1)
// Strict IPv4/CIDR parse, canonical string format & subnet containment match contracts.
import std/net-address

fn std_ip_cidr_prefix_ok(p:int) -> int = (p >= 0 && p <= 32) ? 1 : 0;
fn std_ip_pack_v4(a:int, b:int, c:int, d:int) -> int =
  ((a & 255) * 16777216) + ((b & 255) * 65536) + ((c & 255) * 256) + (d & 255);
fn std_ip_valid_v4(a:int, b:int, c:int, d:int) -> int =
  (std_net_is_ipv4_octet(a) == 1 && std_net_is_ipv4_octet(b) == 1 &&
   std_net_is_ipv4_octet(c) == 1 && std_net_is_ipv4_octet(d) == 1) ? 1 : 0;
fn std_ip_err_ok() -> int = 0;
fn std_ip_err_format() -> int = 1;
fn std_ip_err_leading_zero() -> int = 2;
fn std_ip_err_range() -> int = 3;

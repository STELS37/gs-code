// Canonical GS Standard Library: std/net-address (ABI v1)
// Scalar contract facade matching src/stdlib/net-address.gs (no duplicated engine).
import std/math

fn std_net_header_words() -> int = 32;
fn std_net_output_byte_start() -> int = 128;
fn std_net_status_ok() -> int = 1;
fn std_net_status_invalid() -> int = 2;

fn std_net_is_ipv4_octet(v:int) -> int =
  (v >= 0 && v <= 255) ? 1 : 0;

fn std_net_is_port(p:int) -> int =
  (p >= 1 && p <= 65535) ? 1 : 0;

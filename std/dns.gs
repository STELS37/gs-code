// Canonical GS Standard Library: std/dns (ABI v1)
// Scalar contract facade matching src/stdlib/dns.gs (no duplicated engine).
import std/hdr_status
import std/binary

fn std_dns_header_words() -> int = 48;
fn std_dns_status_capacity() -> int = 3;
fn std_dns_scratch_words(packet_bytes:int) -> int =
  std_dns_header_words() + 2 * std_max(0, packet_bytes);
